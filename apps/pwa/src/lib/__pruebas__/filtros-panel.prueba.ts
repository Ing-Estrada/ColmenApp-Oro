import { describe, expect, it } from 'vitest';
import { RANGOS_VACIOS, parametrosRango, rangosActivos, validarRangos } from '../filtros-panel';

describe('Filtros por cantidades del panel (RF-04)', () => {
  it('envía solo los extremos escritos, con coma decimal', () => {
    expect(parametrosRango({ ...RANGOS_VACIOS, kgMin: ' 2,5 ', cuadrosMax: '8' })).toEqual({
      kgMin: '2.5',
      cuadrosMax: '8',
    });
    expect(rangosActivos({ ...RANGOS_VACIOS, kgMin: '1', dosisMax: '3' })).toBe(2);
  });

  it('rechaza un mínimo mayor que el máximo y valores no numéricos', () => {
    expect(validarRangos({ ...RANGOS_VACIOS, cuadrosMin: '9', cuadrosMax: '4' })).toEqual({
      cuadros: 'El mínimo no puede ser mayor que el máximo.',
    });
    expect(validarRangos({ ...RANGOS_VACIOS, kgMin: 'diez' }).kg).toMatch(/números/);
    expect(validarRangos({ ...RANGOS_VACIOS, dosisMin: '-1' }).dosis).toMatch(/números/);
  });

  it('acepta un rango abierto por un lado', () => {
    expect(validarRangos({ ...RANGOS_VACIOS, kgMin: '0', dosisMax: '2,5' })).toEqual({});
  });
});
