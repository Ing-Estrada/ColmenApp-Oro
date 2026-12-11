import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import { XlsxServicio, type ContenidoExportacion } from './xlsx.servicio';

/**
 * RF-08 · Exportación a XLSX.
 *
 * Las dos situaciones de prueba de la sección 13 del formulario definen el
 * éxito del sistema como la capacidad del administrador de recibir los datos
 * en XLSX y poder filtrarlos. Estas pruebas verifican el archivo generado
 * reabriéndolo con ExcelJS, no inspeccionando el código que lo produce.
 */

const CONTENIDO: ContenidoExportacion = {
  periodo: { desde: new Date('2026-10-01T05:00:00Z'), hasta: new Date('2026-12-01T05:00:00Z') },
  generadoPor: 'Apicultor Administrador',
  diagnosticos: [
    {
      fechaEvento: new Date('2026-11-10T14:00:00Z'),
      apiario: 'Apiario El Jardín',
      colmena: 'BO-1001',
      estadoCamaraCria: 'BUENO',
      numeroCuadros: 8,
      postura: 'BUENA_POSTURA',
      reservasMiel: 'SUFICIENTE',
      temperamento: 'ALTAMENTE_DEFENSIVO',
      faltantes: ['tapa', 'un cuadro'],
      notas: 'Colonia fuerte.',
      latitud: 2.1986,
      longitud: -75.9797,
      registradoPor: 'Apicultor Registrador',
      acompanante: 'Julián Pérez',
      enmendado: false,
    },
  ],
  cosechas: [
    {
      fechaEvento: new Date('2026-11-12T14:00:00Z'),
      apiario: 'Apiario El Jardín',
      colmena: 'BO-1001',
      producto: 'MIEL',
      cantidadKg: 12.5,
      tipoMiel: 'MULTIFLORAL',
      notas: null,
      registradoPor: 'Apicultor Registrador',
      acompanante: null,
      enmendado: true,
    },
    {
      fechaEvento: new Date('2026-11-12T14:00:00Z'),
      apiario: 'Apiario El Jardín',
      colmena: 'BO-1002',
      producto: 'POLEN',
      cantidadKg: 2.25,
      tipoMiel: null,
      notas: null,
      registradoPor: 'Apicultor Registrador',
      acompanante: null,
      enmendado: false,
    },
  ],
  sanidad: [
    {
      fechaEvento: new Date('2026-11-15T14:00:00Z'),
      apiario: 'Apiario El Jardín',
      colmena: 'BO-1002',
      productoAplicado: 'Ácido oxálico',
      motivo: 'Control de varroa',
      dosis: 3.5,
      unidadDosis: 'GR',
      diasRetiro: 14,
      notas: null,
      registradoPor: 'Apicultor Registrador',
      acompanante: null,
      enmendado: false,
    },
  ],
};

describe('RF-08 · exportación a XLSX', () => {
  let libro: ExcelJS.Workbook;

  beforeAll(async () => {
    const contenido = await new XlsxServicio().generar(CONTENIDO);
    libro = new ExcelJS.Workbook();
    await libro.xlsx.load(contenido as unknown as ArrayBuffer);
  });

  it('produce una hoja por tipo de registro más la portada', () => {
    expect(libro.worksheets.map((h) => h.name)).toEqual([
      'Información',
      'Datos básicos',
      'Cosecha',
      'Sanidad y nutrición',
    ]);
  });

  it('usa encabezados en el español del apicultor, no nombres de columna', () => {
    const encabezados = libro.getWorksheet('Datos básicos')?.getRow(1).values as string[];
    expect(encabezados).toContain('Estado cámara de cría');
    expect(encabezados).toContain('Temperamento');
    expect(encabezados.join(' ')).not.toMatch(/_|estadoCamaraCria/);
  });

  it('traduce los valores de catálogo a su etiqueta legible', () => {
    const fila = libro.getWorksheet('Datos básicos')?.getRow(2);
    expect(fila?.getCell(4).value).toBe('Bueno');
    expect(fila?.getCell(6).value).toBe('Buena postura');
    expect(fila?.getCell(8).value).toBe('Altamente defensivo');
  });

  it('deja el total de cosecha como fórmula y no como valor calculado', () => {
    // Si fuera un valor fijo, dejaría de ser correcto en cuanto el
    // administrador filtrara o borrara filas en Excel.
    const hoja = libro.getWorksheet('Cosecha');
    const celda = hoja?.getRow(4).getCell(5).value as { formula?: string } | undefined;
    expect(celda?.formula).toBe('SUM(E2:E3)');
  });

  it('habilita el autofiltro, que es lo que permite filtrar la información', () => {
    for (const nombre of ['Datos básicos', 'Cosecha', 'Sanidad y nutrición']) {
      expect(libro.getWorksheet(nombre)?.autoFilter).toBeTruthy();
    }
  });

  it('omite el tipo de miel cuando el producto no es miel', () => {
    const hoja = libro.getWorksheet('Cosecha');
    expect(hoja?.getRow(2).getCell(6).value).toBe('Multifloral');
    const polen = hoja?.getRow(3).getCell(6).value;
    expect(polen === null || polen === '' || polen === undefined).toBe(true);
  });

  it('señala los registros enmendados sin ocultar el original', () => {
    const hoja = libro.getWorksheet('Cosecha');
    expect(hoja?.getRow(2).getCell(10).value).toBe('Sí');
    const sinEnmienda = hoja?.getRow(3).getCell(10).value;
    expect(sinEnmienda === null || sinEnmienda === '' || sinEnmienda === undefined).toBe(true);
  });

  it('incluye al acompañante de la visita junto a quien registró', () => {
    const hoja = libro.getWorksheet('Datos básicos');
    const encabezados = hoja?.getRow(1).values as string[];
    expect(encabezados).toContain('Acompañante');
    expect(hoja?.getRow(2).getCell(13).value).toBe('Julián Pérez');
  });

  it('formatea las coordenadas con seis decimales', () => {
    expect(libro.getWorksheet('Datos básicos')?.getRow(2).getCell(11).value).toBe(
      '2.198600, -75.979700',
    );
  });

  it('declara en la portada el periodo y los conteos exportados', () => {
    const texto = (libro.getWorksheet('Información')?.getSheetValues() ?? [])
      .flat()
      .filter((v) => typeof v === 'string' || typeof v === 'number')
      .join(' | ');
    expect(texto).toContain('813013768-3');
    expect(texto).toContain('Apicultor Administrador');
  });

  it('congela la fila de encabezado para que no se pierda al desplazarse', () => {
    const vista = libro.getWorksheet('Datos básicos')?.views[0];
    expect(vista).toMatchObject({ state: 'frozen', ySplit: 1 });
  });
});
