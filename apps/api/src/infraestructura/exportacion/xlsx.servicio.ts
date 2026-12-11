import { Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';
import { ETIQUETAS, formatearCoordenadas } from '@colmenapp/shared';

/**
 * Exportación a XLSX (RF-08).
 *
 * No es una función accesoria. Las dos situaciones de prueba de la sección 13
 * del formulario definen el éxito del sistema como la capacidad del
 * administrador de «recibir los datos en formato xlsx (Excel)». El archivo que
 * produce este servicio es, literalmente, el criterio de aceptación.
 *
 * De ahí tres decisiones:
 *
 *  - **Encabezados en el español del apicultor**, no nombres de columna de la
 *    base de datos: «Estado cámara de cría», no `estado_camara_cria`.
 *  - **Valores con su etiqueta legible**: «Altamente defensivo», no
 *    `ALTAMENTE_DEFENSIVO`.
 *  - **Una hoja por tipo de registro**, como el cliente describe los tres
 *    informes de la sección 7, más una hoja de portada con el alcance del
 *    archivo para que no quede duda de qué contiene ni de cuándo se generó.
 */

export interface FilaDiagnostico {
  readonly fechaEvento: Date;
  readonly apiario: string;
  readonly colmena: string;
  readonly estadoCamaraCria: keyof typeof ETIQUETAS.estadoCamaraCria;
  readonly numeroCuadros: number;
  readonly postura: keyof typeof ETIQUETAS.postura;
  readonly reservasMiel: keyof typeof ETIQUETAS.nivelReservaMiel;
  readonly temperamento: keyof typeof ETIQUETAS.temperamento;
  readonly faltantes: string[];
  readonly notas: string | null;
  readonly latitud: number | null;
  readonly longitud: number | null;
  readonly registradoPor: string;
  /** Apicultor que acompañó la visita, si lo hubo. */
  readonly acompanante: string | null;
  readonly enmendado: boolean;
}

export interface FilaCosecha {
  readonly fechaEvento: Date;
  readonly apiario: string;
  readonly colmena: string;
  readonly producto: keyof typeof ETIQUETAS.productoCosecha;
  readonly cantidadKg: number;
  readonly tipoMiel: keyof typeof ETIQUETAS.tipoMiel | null;
  readonly notas: string | null;
  readonly registradoPor: string;
  /** Apicultor que acompañó la visita, si lo hubo. */
  readonly acompanante: string | null;
  readonly enmendado: boolean;
}

export interface FilaSanidad {
  readonly fechaEvento: Date;
  readonly apiario: string;
  readonly colmena: string;
  readonly productoAplicado: string;
  readonly motivo: string;
  readonly dosis: number;
  readonly unidadDosis: keyof typeof ETIQUETAS.unidadDosis;
  readonly diasRetiro: number | null;
  readonly notas: string | null;
  readonly registradoPor: string;
  /** Apicultor que acompañó la visita, si lo hubo. */
  readonly acompanante: string | null;
  readonly enmendado: boolean;
}

export interface ContenidoExportacion {
  readonly diagnosticos: FilaDiagnostico[];
  readonly cosechas: FilaCosecha[];
  readonly sanidad: FilaSanidad[];
  readonly periodo: { readonly desde: Date; readonly hasta: Date };
  readonly generadoPor: string;
}

const ORO = 'FFC9C34F';
const TIERRA = 'FF5C4118';
const FORMATO_FECHA = 'dd/mm/yyyy';

@Injectable()
export class XlsxServicio {
  async generar(contenido: ContenidoExportacion): Promise<Buffer> {
    const libro = new ExcelJS.Workbook();
    libro.creator = 'ColmenApp Oro';
    libro.created = new Date();

    this.hojaPortada(libro, contenido);
    this.hojaDiagnosticos(libro, contenido.diagnosticos);
    this.hojaCosechas(libro, contenido.cosechas);
    this.hojaSanidad(libro, contenido.sanidad);

    const datos = await libro.xlsx.writeBuffer();
    return Buffer.from(datos);
  }

  private hojaPortada(libro: ExcelJS.Workbook, c: ContenidoExportacion): void {
    const hoja = libro.addWorksheet('Información');
    hoja.columns = [{ width: 32 }, { width: 50 }];

    const filas: [string, string | number][] = [
      ['Asociación', 'Asociación de Apicultores Botón de Oro'],
      ['NIT', '813013768-3'],
      ['Sistema', 'ColmenApp Oro'],
      ['Periodo exportado', `${this.fecha(c.periodo.desde)} a ${this.fecha(c.periodo.hasta)}`],
      ['Generado el', this.fechaHora(new Date())],
      ['Generado por', c.generadoPor],
      ['Visitas de diagnóstico', c.diagnosticos.length],
      ['Registros de cosecha', c.cosechas.length],
      ['Registros de sanidad', c.sanidad.length],
    ];

    hoja.addRow(['ColmenApp Oro — Exportación de registros']).font = {
      bold: true,
      size: 14,
      color: { argb: TIERRA },
    };
    hoja.addRow([]);

    for (const [etiqueta, valor] of filas) {
      const fila = hoja.addRow([etiqueta, valor]);
      fila.getCell(1).font = { bold: true };
    }

    hoja.addRow([]);
    const nota = hoja.addRow([
      'Nota',
      'Los registros marcados como enmendados fueron corregidos mediante un asiento ' +
        'posterior. El registro original se conserva en el sistema y no se modificó.',
    ]);
    nota.getCell(1).font = { bold: true };
    nota.getCell(2).alignment = { wrapText: true, vertical: 'top' };
    nota.height = 40;
  }

  private hojaDiagnosticos(libro: ExcelJS.Workbook, filas: FilaDiagnostico[]): void {
    const hoja = this.nuevaHoja(libro, 'Datos básicos', [
      ['Fecha', 14],
      ['Apiario', 22],
      ['Colmena', 14],
      ['Estado cámara de cría', 20],
      ['Cuadros', 10],
      ['Postura', 22],
      ['Reservas de miel', 18],
      ['Temperamento', 20],
      ['Elementos faltantes', 28],
      ['Notas', 40],
      ['Coordenadas', 24],
      ['Registrado por', 24],
      ['Acompañante', 24],
      ['Enmendado', 12],
    ]);

    for (const f of filas) {
      hoja.addRow([
        f.fechaEvento,
        f.apiario,
        f.colmena,
        ETIQUETAS.estadoCamaraCria[f.estadoCamaraCria],
        f.numeroCuadros,
        ETIQUETAS.postura[f.postura],
        ETIQUETAS.nivelReservaMiel[f.reservasMiel],
        ETIQUETAS.temperamento[f.temperamento],
        f.faltantes.join(', '),
        f.notas ?? '',
        f.latitud !== null && f.longitud !== null
          ? formatearCoordenadas({ latitud: f.latitud, longitud: f.longitud })
          : '',
        f.registradoPor,
        f.acompanante ?? '',
        f.enmendado ? 'Sí' : '',
      ]);
    }

    this.ajustar(hoja, { columnasFecha: [1] });
  }

  private hojaCosechas(libro: ExcelJS.Workbook, filas: FilaCosecha[]): void {
    const hoja = this.nuevaHoja(libro, 'Cosecha', [
      ['Fecha', 14],
      ['Apiario', 22],
      ['Colmena', 14],
      ['Producto', 16],
      ['Cantidad (kg)', 14],
      ['Tipo de miel', 20],
      ['Notas', 40],
      ['Registrado por', 24],
      ['Acompañante', 24],
      ['Enmendado', 12],
    ]);

    for (const f of filas) {
      hoja.addRow([
        f.fechaEvento,
        f.apiario,
        f.colmena,
        ETIQUETAS.productoCosecha[f.producto],
        f.cantidadKg,
        f.tipoMiel ? ETIQUETAS.tipoMiel[f.tipoMiel] : '',
        f.notas ?? '',
        f.registradoPor,
        f.acompanante ?? '',
        f.enmendado ? 'Sí' : '',
      ]);
    }

    // El administrador necesita totalizar la cosecha; se deja la fórmula en la
    // hoja en lugar de un valor calculado, para que siga siendo correcta si
    // filtra o elimina filas en Excel.
    if (filas.length > 0) {
      const total = hoja.addRow([]);
      total.getCell(4).value = 'Total';
      total.getCell(4).font = { bold: true };
      total.getCell(5).value = { formula: `SUM(E2:E${filas.length + 1})` };
      total.getCell(5).font = { bold: true };
      total.getCell(5).numFmt = '#,##0.000';
    }

    this.ajustar(hoja, { columnasFecha: [1], columnasDecimales: [5] });
  }

  private hojaSanidad(libro: ExcelJS.Workbook, filas: FilaSanidad[]): void {
    const hoja = this.nuevaHoja(libro, 'Sanidad y nutrición', [
      ['Fecha', 14],
      ['Apiario', 22],
      ['Colmena', 14],
      ['Producto aplicado', 26],
      ['Enfermedad o motivo', 30],
      ['Dosis', 12],
      ['Unidad', 10],
      ['Días de retiro', 14],
      ['Notas', 40],
      ['Registrado por', 24],
      ['Acompañante', 24],
      ['Enmendado', 12],
    ]);

    for (const f of filas) {
      hoja.addRow([
        f.fechaEvento,
        f.apiario,
        f.colmena,
        f.productoAplicado,
        f.motivo,
        f.dosis,
        ETIQUETAS.unidadDosis[f.unidadDosis],
        f.diasRetiro ?? '',
        f.notas ?? '',
        f.registradoPor,
        f.acompanante ?? '',
        f.enmendado ? 'Sí' : '',
      ]);
    }

    this.ajustar(hoja, { columnasFecha: [1], columnasDecimales: [6] });
  }

  private nuevaHoja(
    libro: ExcelJS.Workbook,
    nombre: string,
    columnas: [string, number][],
  ): ExcelJS.Worksheet {
    const hoja = libro.addWorksheet(nombre, {
      views: [{ state: 'frozen', ySplit: 1 }],
    });

    hoja.columns = columnas.map(([, ancho]) => ({ width: ancho }));

    const encabezado = hoja.addRow(columnas.map(([titulo]) => titulo));
    encabezado.font = { bold: true, color: { argb: TIERRA } };
    encabezado.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ORO } };
    encabezado.alignment = { vertical: 'middle', wrapText: true };
    encabezado.height = 28;

    return hoja;
  }

  private ajustar(
    hoja: ExcelJS.Worksheet,
    opciones: { columnasFecha?: number[]; columnasDecimales?: number[] },
  ): void {
    for (const indice of opciones.columnasFecha ?? []) {
      hoja.getColumn(indice).numFmt = FORMATO_FECHA;
    }
    for (const indice of opciones.columnasDecimales ?? []) {
      hoja.getColumn(indice).numFmt = '#,##0.000';
    }

    // El autofiltro es lo que permite al administrador «filtrar información
    // numérica de las colmenas», que es el resultado esperado de la segunda
    // situación de prueba del cliente.
    if (hoja.rowCount > 1 && hoja.columnCount > 0) {
      hoja.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: 1, column: hoja.columnCount },
      };
    }
  }

  private fecha(valor: Date): string {
    return valor.toLocaleDateString('es-CO', { timeZone: 'America/Bogota' });
  }

  private fechaHora(valor: Date): string {
    return valor.toLocaleString('es-CO', { timeZone: 'America/Bogota' });
  }
}
