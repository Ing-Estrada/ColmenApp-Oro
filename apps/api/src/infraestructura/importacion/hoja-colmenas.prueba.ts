import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { COLUMNAS_IMPORTACION } from '@colmenapp/shared';
import {
  ArchivoNoValido,
  generarPlantillaColmenas,
  leerHojaColmenas,
  normalizar,
} from './hoja-colmenas';

/**
 * RF-14 · Lectura del Excel de carga inicial. El formato real del cliente no
 * se conoce con certeza: la lectura debe tolerar títulos encima de los
 * encabezados, variantes de nombre y filas vacías.
 */

async function libro(
  construir: (hoja: ExcelJS.Worksheet) => void,
  nombre = 'Hoja1',
): Promise<Buffer> {
  const l = new ExcelJS.Workbook();
  construir(l.addWorksheet(nombre));
  return Buffer.from(await l.xlsx.writeBuffer());
}

describe('RF-14 · lectura del Excel de colmenas', () => {
  it('encuentra los encabezados bajo un título y reconoce variantes de nombre', async () => {
    const archivo = await libro((h) => {
      h.addRow(['Inventario 2026 — Asociación']);
      h.addRow(['APIARIO', 'Codigo', 'Observaciones', 'Fecha de instalación']);
      h.addRow(['El Jardín', 'BO-01', 'Fuerte', new Date(Date.UTC(2025, 2, 10))]);
      h.addRow([]);
      h.addRow(['El Jardín', 12, null, '15/04/2025']);
    }, 'Mis colmenas');

    const leida = await leerHojaColmenas(archivo);
    expect(leida.hoja).toBe('Mis colmenas');
    // La fila vacía no aparece y cada fila conserva su número en la hoja.
    expect(leida.filas.map((f) => f.fila)).toEqual([3, 5]);
    expect(leida.filas[0]?.valores).toMatchObject({
      apiario: 'El Jardín',
      codigo: 'BO-01',
      notas: 'Fuerte',
    });
    expect(leida.filas[0]?.valores.instaladaEn).toBeInstanceOf(Date);
    // Un código numérico en Excel llega como texto.
    expect(leida.filas[1]?.valores).toMatchObject({ codigo: '12', instaladaEn: '15/04/2025' });
  });

  it('lee texto enriquecido y el resultado de las fórmulas', async () => {
    const archivo = await libro((h) => {
      h.addRow(['Apiario', 'Colmena']);
      h.addRow([
        { richText: [{ text: 'Apiario ' }, { text: 'Dos', font: { bold: true } }] },
        { formula: '"BO-"&"07"', result: 'BO-07' },
      ]);
    });
    const leida = await leerHojaColmenas(archivo);
    expect(leida.filas[0]?.valores).toEqual({ apiario: 'Apiario Dos', codigo: 'BO-07' });
  });

  it('busca la hoja correcta entre varias', async () => {
    const l = new ExcelJS.Workbook();
    l.addWorksheet('Portada').addRow(['Resumen general']);
    const datos = l.addWorksheet('Datos');
    datos.addRow(['Apiario', 'Código']);
    datos.addRow(['El Jardín', 'BO-03']);
    const leida = await leerHojaColmenas(Buffer.from(await l.xlsx.writeBuffer()));
    expect(leida.hoja).toBe('Datos');
    expect(leida.filas).toHaveLength(1);
  });

  it('explica en español cuando el archivo no es un Excel', async () => {
    await expect(leerHojaColmenas(Buffer.from('apiario;codigo\nEl Jardín;BO-01'))).rejects.toThrow(
      ArchivoNoValido,
    );
    await expect(leerHojaColmenas(Buffer.from('apiario;codigo'))).rejects.toThrow(/Guardar como/);
  });

  it('explica qué columnas faltan', async () => {
    const archivo = await libro((h) => h.addRow(['Nombre', 'Cantidad']));
    await expect(leerHojaColmenas(archivo)).rejects.toThrow(/«Apiario» y «Código»/);
  });

  it('normaliza tildes, mayúsculas y espacios', () => {
    expect(normalizar('  Código  de la   Colmena ')).toBe('codigo de la colmena');
    expect(normalizar('N.º de colmena')).toBe('n.o de colmena');
  });
});

describe('RF-14 · plantilla de carga', () => {
  it('trae los encabezados reconocidos y la lista de estados válidos', async () => {
    const l = new ExcelJS.Workbook();
    await l.xlsx.load((await generarPlantillaColmenas()) as unknown as ExcelJS.Buffer);
    const hoja = l.getWorksheet('Colmenas');
    expect(hoja?.getRow(1).values).toEqual([undefined, ...COLUMNAS_IMPORTACION]);
    expect(hoja?.getCell('C2').dataValidation).toMatchObject({ type: 'list' });
    expect(l.getWorksheet('Instrucciones')).toBeDefined();
  });

  it('se puede leer de vuelta: la plantilla vacía no tiene filas', async () => {
    const leida = await leerHojaColmenas(await generarPlantillaColmenas());
    expect(leida).toEqual({ hoja: 'Colmenas', filas: [] });
  });
});
