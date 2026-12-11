import type { ValoresRegistro } from '@colmenapp/shared';
import { describe, expect, it } from 'vitest';
import {
  type ColmenaParaNecesidades,
  NECESIDAD_ALIMENTACION,
  resumirNecesidades,
} from './necesidades.consulta';

const diagnostico = (
  faltantes: string[],
  reservasMiel: 'ABUNDANTE' | 'SUFICIENTE' | 'ESCASA' | 'NULA' = 'SUFICIENTE',
): ValoresRegistro =>
  ({
    tipo: 'DIAGNOSTICO',
    estadoCamaraCria: 'BUENO',
    numeroCuadros: 8,
    postura: 'BUENA_POSTURA',
    reservasMiel,
    temperamento: 'NOBLE',
    faltantes,
    notas: null,
  }) as ValoresRegistro;

const colmena = (
  apiarioNombre: string,
  codigo: string,
  valores: ValoresRegistro | null,
  fecha = '2026-12-01T15:00:00Z',
): ColmenaParaNecesidades => ({
  apiarioId: `id-${apiarioNombre}`,
  apiarioNombre,
  codigo,
  ultimoDiagnostico: valores ? { fecha: new Date(fecha), valores } : null,
});

describe('Resumen de necesidades por apiario (RF-05)', () => {
  it('junta los faltantes iguales aunque se hayan escrito distinto', () => {
    const [apiario] = resumirNecesidades([
      colmena('El Roble', 'C-2', diagnostico(['Cera estampada', 'Núcleo'])),
      colmena('El Roble', 'C-10', diagnostico(['cera estampada '])),
      colmena('El Roble', 'C-1', diagnostico([])),
    ]);
    expect(apiario?.colmenasActivas).toBe(3);
    expect(apiario?.necesidades[0]).toEqual({
      necesidad: 'Cera estampada',
      origen: 'faltante',
      colmenas: ['C-2', 'C-10'],
    });
    expect(apiario?.necesidades[1]?.necesidad).toBe('Núcleo');
  });

  it('pide alimentación cuando las reservas quedaron escasas o nulas', () => {
    const [apiario] = resumirNecesidades([
      colmena('La Ceiba', 'A-1', diagnostico([], 'ESCASA')),
      colmena('La Ceiba', 'A-2', diagnostico([], 'NULA')),
      colmena('La Ceiba', 'A-3', diagnostico([], 'ABUNDANTE')),
    ]);
    expect(apiario?.necesidades).toEqual([
      { necesidad: NECESIDAD_ALIMENTACION, origen: 'alimentacion', colmenas: ['A-1', 'A-2'] },
    ]);
  });

  it('cuenta las colmenas sin diagnóstico y la fecha del diagnóstico más antiguo', () => {
    const [apiario] = resumirNecesidades([
      colmena('El Roble', 'C-1', diagnostico(['Alza']), '2026-11-02T14:00:00Z'),
      colmena('El Roble', 'C-2', diagnostico([]), '2026-12-05T14:00:00Z'),
      colmena('El Roble', 'C-3', null),
    ]);
    expect(apiario?.colmenasActivas).toBe(3);
    expect(apiario?.colmenasConDiagnostico).toBe(2);
    expect(apiario?.diagnosticoMasAntiguo).toBe('2026-11-02T14:00:00.000Z');
  });

  it('ordena los apiarios por nombre y deja vacío el que no necesita nada', () => {
    const resumen = resumirNecesidades([
      colmena('Zapote', 'Z-1', diagnostico(['Vitaminas'])),
      colmena('Arrayán', 'R-1', diagnostico([])),
    ]);
    expect(resumen.map((a) => a.apiarioNombre)).toEqual(['Arrayán', 'Zapote']);
    expect(resumen[0]?.necesidades).toEqual([]);
  });
});
