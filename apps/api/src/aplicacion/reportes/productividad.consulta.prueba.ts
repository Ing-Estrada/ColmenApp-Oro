import { Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaServicio } from '../../infraestructura/prisma/prisma.servicio';
import { ProductividadConsulta } from './productividad.consulta';

/**
 * RF-12 · Colmenas más productoras. La clasificación debe contar cada cosecha
 * con su valor VIGENTE (RF-07): una cantidad corregida cuenta corregida y una
 * cosecha corregida de polen a miel cuenta como miel.
 */

const kg = (n: number) => new Prisma.Decimal(n);

const vacios = {
  estadoCamaraCria: null,
  numeroCuadros: null,
  postura: null,
  reservasMiel: null,
  temperamento: null,
  faltantes: [],
  producto: null,
  cantidadKg: null,
  tipoMiel: null,
  productoAplicado: null,
  motivo: null,
  dosis: null,
  unidadDosis: null,
  diasRetiro: null,
  notas: null,
};

function cosecha(
  colmenaId: string,
  codigo: string,
  fecha: string,
  producto: string,
  cantidad: number,
  enmiendas: object[] = [],
) {
  return {
    ...vacios,
    tipo: 'COSECHA',
    colmenaId,
    fechaEvento: new Date(fecha),
    producto,
    cantidadKg: kg(cantidad),
    tipoMiel: producto === 'MIEL' ? 'MULTIFLORAL' : null,
    colmena: { codigo, estado: 'ACTIVA', apiario: { nombre: 'Apiario El Jardín' } },
    enmiendas,
  };
}

function consulta() {
  const cosechas = [
    cosecha('a', 'BO-1', '2026-11-01T15:00:00Z', 'MIEL', 3),
    // Se registraron 4 kg y se corrigió a 6.
    cosecha('a', 'BO-1', '2026-11-20T15:00:00Z', 'MIEL', 4, [{ correcciones: { cantidadKg: 6 } }]),
    // Se registró como polen y se corrigió a miel: cuenta como miel.
    cosecha('b', 'BO-2', '2026-11-10T15:00:00Z', 'POLEN', 10, [
      { correcciones: { producto: 'MIEL', tipoMiel: 'MONOFLORAL' } },
    ]),
    // Propóleo: no entra en la clasificación de miel.
    cosecha('c', 'BO-3', '2026-11-11T15:00:00Z', 'PROPOLEO', 50),
  ];
  const diagnosticos = [
    {
      ...vacios,
      tipo: 'DIAGNOSTICO',
      colmenaId: 'b',
      estadoCamaraCria: 'BUENO',
      numeroCuadros: 9,
      postura: 'BUENA_POSTURA',
      reservasMiel: 'SUFICIENTE',
      temperamento: 'NOBLE',
      // El temperamento se corrigió después de la visita.
      enmiendas: [{ correcciones: { temperamento: 'DEFENSIVO' } }],
    },
  ];
  const findMany = vi.fn().mockResolvedValueOnce(cosechas).mockResolvedValueOnce(diagnosticos);
  return new ProductividadConsulta({ registroCampo: { findMany } } as unknown as PrismaServicio);
}

describe('RF-12 · colmenas más productoras', () => {
  it('ordena por kilos vigentes, con las correcciones aplicadas', async () => {
    const r = await consulta().calcular({ producto: 'MIEL', limite: 50 });
    expect(r.colmenas.map((c) => [c.codigo, c.totalKg, c.cosechas])).toEqual([
      ['BO-2', 10, 1],
      ['BO-1', 9, 2],
    ]);
    expect(r.totalKg).toBe(19);
    expect(r.colmenasConCosecha).toBe(2);
    expect(r.colmenas[1]).toMatchObject({ promedioKg: 4.5, posicion: 2 });
  });

  it('acompaña cada colmena con el temperamento vigente de su último diagnóstico', async () => {
    const r = await consulta().calcular({ producto: 'MIEL', limite: 50 });
    expect(r.colmenas[0]).toMatchObject({ temperamento: 'DEFENSIVO', estadoCamaraCria: 'BUENO' });
    expect(r.colmenas[1]).toMatchObject({ temperamento: null });
  });
});
