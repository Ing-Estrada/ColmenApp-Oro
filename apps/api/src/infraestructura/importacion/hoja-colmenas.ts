import ExcelJS from 'exceljs';
import { COLUMNAS_IMPORTACION, ESTADOS_COLMENA, ETIQUETAS } from '@colmenapp/shared';

/**
 * Lectura y plantilla del Excel de carga inicial de colmenas (RF-14).
 *
 * El cliente tiene hoy sus dos apiarios en Excel con un formato propio que no
 * conocemos con certeza. Por eso la lectura es tolerante: busca la fila de
 * encabezados en las primeras filas de cualquier hoja, reconoce variantes
 * («Código», «codigo», «Colmena», «N.º de colmena»…) y no exige el orden de
 * las columnas. Lo que no reconoce lo informa fila por fila en la vista
 * previa, antes de crear nada.
 */

export type CampoImportacion = 'apiario' | 'codigo' | 'estado' | 'instaladaEn' | 'origen' | 'notas';

/** Variantes aceptadas de cada encabezado, ya normalizadas (sin tildes ni mayúsculas). */
const ALIAS: Record<CampoImportacion, readonly string[]> = {
  apiario: ['apiario', 'nombre del apiario', 'nombre apiario'],
  codigo: [
    'codigo',
    'codigo colmena',
    'codigo de la colmena',
    'colmena',
    'id colmena',
    'numero de colmena',
    'n colmena',
    'no colmena',
    'n.o de colmena',
  ],
  estado: ['estado', 'estado de la colmena', 'estado colmena'],
  instaladaEn: [
    'fecha de instalacion',
    'fecha instalacion',
    'instalada',
    'instalacion',
    'instalada en',
  ],
  origen: ['origen', 'procedencia'],
  notas: ['notas', 'nota', 'observaciones', 'observacion'],
};

export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[º°]/g, 'o')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export interface FilaLeida {
  readonly fila: number;
  readonly valores: Partial<Record<CampoImportacion, string | Date>>;
}

export interface HojaLeida {
  readonly hoja: string;
  readonly filas: FilaLeida[];
}

export class ArchivoNoValido extends Error {}

/** Texto de una celda, cualquiera que sea su tipo en ExcelJS. */
function valorDeCelda(celda: ExcelJS.Cell): string | Date | null {
  const v = celda.value;
  if (v === null || v === undefined) return null;
  if (v instanceof Date) return v;
  if (typeof v === 'string') return v.trim() || null;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (typeof v === 'object') {
    if ('richText' in v)
      return (
        v.richText
          .map((t) => t.text)
          .join('')
          .trim() || null
      );
    if ('result' in v) {
      const r = v.result;
      if (r instanceof Date) return r;
      return r === undefined || r === null || typeof r === 'object' ? null : String(r);
    }
    if ('text' in v) return String(v.text).trim() || null;
  }
  return null;
}

/** Ubica la fila de encabezados: la primera, en las 10 primeras, que nombre el apiario y el código. */
function buscarEncabezados(
  hoja: ExcelJS.Worksheet,
): { fila: number; columnas: Map<number, CampoImportacion> } | null {
  const limite = Math.min(hoja.rowCount, 10);
  for (let n = 1; n <= limite; n += 1) {
    const columnas = new Map<number, CampoImportacion>();
    hoja.getRow(n).eachCell((celda, columna) => {
      const texto = valorDeCelda(celda);
      if (typeof texto !== 'string') return;
      const clave = normalizar(texto);
      for (const [campo, alias] of Object.entries(ALIAS) as [
        CampoImportacion,
        readonly string[],
      ][]) {
        if (alias.includes(clave) && ![...columnas.values()].includes(campo)) {
          columnas.set(columna, campo);
        }
      }
    });
    const campos = [...columnas.values()];
    if (campos.includes('apiario') && campos.includes('codigo')) return { fila: n, columnas };
  }
  return null;
}

export async function leerHojaColmenas(contenido: Buffer): Promise<HojaLeida> {
  const libro = new ExcelJS.Workbook();
  try {
    // ExcelJS declara su propio tipo de Buffer; el de Node es compatible.
    await libro.xlsx.load(contenido as unknown as ExcelJS.Buffer);
  } catch {
    throw new ArchivoNoValido(
      'No se pudo leer el archivo. Debe ser un libro de Excel .xlsx; si está en .xls o .csv, ' +
        'ábralo en Excel y use «Guardar como» → «Libro de Excel (.xlsx)».',
    );
  }

  for (const hoja of libro.worksheets) {
    const encabezados = buscarEncabezados(hoja);
    if (!encabezados) continue;

    const filas: FilaLeida[] = [];
    for (let n = encabezados.fila + 1; n <= hoja.rowCount; n += 1) {
      const fila = hoja.getRow(n);
      const valores: Partial<Record<CampoImportacion, string | Date>> = {};
      for (const [columna, campo] of encabezados.columnas) {
        const valor = valorDeCelda(fila.getCell(columna));
        if (valor !== null) valores[campo] = valor;
      }
      // Las filas vacías (frecuentes al final de una hoja) no son errores.
      if (Object.keys(valores).length > 0) filas.push({ fila: n, valores });
    }
    return { hoja: hoja.name, filas };
  }

  throw new ArchivoNoValido(
    'No se encontró una hoja con las columnas «Apiario» y «Código». Use la plantilla o ' +
      'agregue esos encabezados en la primera fila.',
  );
}

const ORO = 'FFC9C34F';
const TIERRA = 'FF5C4118';

/** Plantilla para la carga inicial, con la lista de estados válidos en la columna «Estado». */
export async function generarPlantillaColmenas(): Promise<Buffer> {
  const libro = new ExcelJS.Workbook();
  libro.creator = 'ColmenApp Oro';
  libro.created = new Date();

  const hoja = libro.addWorksheet('Colmenas', { views: [{ state: 'frozen', ySplit: 1 }] });
  const anchos = [26, 16, 18, 22, 26, 40];
  hoja.columns = COLUMNAS_IMPORTACION.map((_, i) => ({ width: anchos[i] ?? 18 }));
  const encabezado = hoja.addRow([...COLUMNAS_IMPORTACION]);
  encabezado.font = { bold: true, color: { argb: TIERRA } };
  encabezado.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ORO } };
  encabezado.height = 24;

  const estados = ESTADOS_COLMENA.map((e) => ETIQUETAS.estadoColmena[e]).join(',');
  for (let n = 2; n <= 500; n += 1) {
    hoja.getCell(n, 3).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: [`"${estados}"`],
      showErrorMessage: true,
      errorTitle: 'Estado no válido',
      error: `Use uno de: ${estados.replaceAll(',', ', ')}.`,
    };
    hoja.getCell(n, 4).numFmt = 'dd/mm/yyyy';
  }

  const ayuda = libro.addWorksheet('Instrucciones');
  ayuda.columns = [{ width: 24 }, { width: 80 }];
  const titulo = ayuda.addRow(['Carga inicial de colmenas — ColmenApp Oro']);
  titulo.font = { bold: true, size: 14, color: { argb: TIERRA } };
  ayuda.addRow([]);
  const filas: [string, string][] = [
    ['Apiario', 'Obligatorio. Si el apiario no existe en el sistema, se crea al importar.'],
    [
      'Código',
      'Obligatorio. El rótulo pintado en la colmena (por ejemplo BO-01). No puede repetirse.',
    ],
    ['Estado', `Opcional. ${estados.replaceAll(',', ', ')}. Si se deja vacío: Activa.`],
    ['Fecha de instalación', 'Opcional. Día en que se instaló la colmena (dd/mm/aaaa).'],
    ['Origen', 'Opcional. Por ejemplo: captura de enjambre, división, compra de núcleo.'],
    ['Notas', 'Opcional.'],
  ];
  for (const [campo, texto] of filas) {
    const fila = ayuda.addRow([campo, texto]);
    fila.getCell(1).font = { bold: true };
    fila.getCell(2).alignment = { wrapText: true, vertical: 'top' };
  }
  ayuda.addRow([]);
  ayuda
    .addRow([
      'Antes de importar',
      'El sistema muestra una vista previa con el resultado de cada fila. No se crea nada ' +
        'hasta que usted confirme, y si alguna fila tiene un error no se importa ninguna.',
    ])
    .getCell(2).alignment = { wrapText: true, vertical: 'top' };

  return Buffer.from(await libro.xlsx.writeBuffer());
}
