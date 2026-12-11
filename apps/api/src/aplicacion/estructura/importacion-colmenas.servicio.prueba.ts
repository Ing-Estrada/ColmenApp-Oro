import { BadRequestException } from '@nestjs/common';
import ExcelJS from 'exceljs';
import { describe, expect, it, vi } from 'vitest';
import type { UsuarioSesion } from '@colmenapp/shared';
import type { AuditoriaServicio } from '../../infraestructura/auditoria/auditoria.servicio';
import type { PrismaServicio } from '../../infraestructura/prisma/prisma.servicio';
import { ImportacionColmenasServicio } from './importacion-colmenas.servicio';

/**
 * RF-14 · Revisión fila por fila de la carga inicial. Se prueba sin base de
 * datos: lo existente (apiarios y colmenas) se simula, y lo que importa es el
 * veredicto de cada fila antes de crear nada.
 */

const ADMIN: UsuarioSesion = {
  id: '00000000-0000-4000-8000-000000000001',
  usuario: 'admin',
  nombreCompleto: 'Apicultor Administrador',
  rol: 'ADMINISTRADOR',
  autorizacionDatosVigente: true,
};

function servicio() {
  const prisma = {
    apiario: {
      findMany: vi.fn().mockResolvedValue([
        { id: 'a1', nombre: 'Apiario El Jardín', activo: true },
        { id: 'a2', nombre: 'Apiario Viejo', activo: false },
      ]),
    },
    colmena: {
      findMany: vi
        .fn()
        .mockResolvedValue([{ codigo: 'BO-1001', apiario: { nombre: 'Apiario El Jardín' } }]),
    },
    $transaction: vi.fn(),
  };
  const auditoria = { asentar: vi.fn() };
  return {
    prisma,
    s: new ImportacionColmenasServicio(
      prisma as unknown as PrismaServicio,
      auditoria as unknown as AuditoriaServicio,
    ),
  };
}

async function base64(filas: unknown[][]): Promise<string> {
  const l = new ExcelJS.Workbook();
  const h = l.addWorksheet('Colmenas');
  h.addRow(['Apiario', 'Código', 'Estado', 'Fecha de instalación', 'Origen', 'Notas']);
  for (const f of filas) h.addRow(f);
  return Buffer.from(await l.xlsx.writeBuffer()).toString('base64');
}

describe('RF-14 · revisión de la carga inicial', () => {
  it('acepta filas válidas, reconoce el apiario sin importar tildes y propone los nuevos', async () => {
    const { s } = servicio();
    const r = await s.importar(
      {
        nombreArchivo: 'colmenas.xlsx',
        confirmar: false,
        contenidoBase64: await base64([
          ['apiario el jardin', 'bo-1011', 'Débil', new Date(Date.UTC(2025, 0, 5)), 'Enjambre', ''],
          ['Apiario Nuevo', 'BO-3001', '', '05/02/2025', '', 'Fuerte'],
        ]),
      },
      ADMIN,
      {},
    );
    expect(r.conErrores).toBe(0);
    expect(r.filas[0]).toMatchObject({
      fila: 2,
      apiario: 'Apiario El Jardín',
      codigo: 'BO-1011',
      estado: 'DEBIL',
      instaladaEn: '2025-01-05',
      origen: 'Enjambre',
    });
    expect(r.filas[1]).toMatchObject({
      estado: 'ACTIVA',
      instaladaEn: '2025-02-05',
      notas: 'Fuerte',
    });
    expect(r.apiariosNuevos).toEqual(['Apiario Nuevo']);
    expect(r.confirmado).toBe(false);
  });

  it('señala cada problema en su fila', async () => {
    const { s } = servicio();
    const r = await s.importar(
      {
        nombreArchivo: 'colmenas.xlsx',
        confirmar: false,
        contenidoBase64: await base64([
          ['Apiario El Jardín', 'BO-2001', '', '', '', ''],
          ['Apiario El Jardín', 'bo-2001', '', '', '', ''],
          ['Apiario El Jardín', 'BO-1001', '', '', '', ''],
          ['Apiario El Jardín', 'BO-2002', 'Muerta', '', '', ''],
          ['Apiario El Jardín', 'BO-2003', '', '30/02/2025', '', ''],
          ['Apiario El Jardín', 'BO-2004', '', '01/01/2999', '', ''],
          ['Apiario Viejo', 'BO-2005', '', '', '', ''],
          [null, 'BO-2006', '', '', '', 'sin apiario'],
          ['Apiario El Jardín', 'BO/2007', '', '', '', ''],
        ]),
      },
      ADMIN,
      {},
    );
    const errores = r.filas.map((f) => f.errores.join(' '));
    expect(errores[0]).toBe('');
    expect(errores[1]).toMatch(/ya aparece en la fila 2/);
    expect(errores[2]).toMatch(/Ya existe la colmena BO-1001/);
    expect(errores[3]).toMatch(/Estado «Muerta» no reconocido/);
    expect(errores[4]).toMatch(/no existe en el calendario/);
    expect(errores[5]).toMatch(/no puede ser futura/);
    expect(errores[6]).toMatch(/está desactivado/);
    expect(errores[7]).toMatch(/Falta el apiario/);
    expect(errores[8]).toMatch(/letras, números/);
    expect(r.conErrores).toBe(8);
  });

  it('con errores, confirmar no crea nada', async () => {
    const { s, prisma } = servicio();
    await expect(
      s.importar(
        {
          nombreArchivo: 'colmenas.xlsx',
          confirmar: true,
          contenidoBase64: await base64([['Apiario El Jardín', 'BO-1001', '', '', '', '']]),
        },
        ADMIN,
        {},
      ),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
