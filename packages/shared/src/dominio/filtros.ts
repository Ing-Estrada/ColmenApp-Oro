import type { ValoresRegistro } from './enmiendas.js';
import type { FiltroRegistros } from './registros.js';

/**
 * Filtros numéricos de la consulta de registros (RF-04, tabla 13 situación 2).
 *
 * Se evalúan sobre los valores vigentes —el original con sus correcciones— y
 * no sobre la columna original: una cosecha corregida de 8 a 12 kg debe
 * aparecer al filtrar «más de 10 kg».
 */

type LimitesNumericos = Pick<
  FiltroRegistros,
  'cuadrosMin' | 'cuadrosMax' | 'kgMin' | 'kgMax' | 'dosisMin' | 'dosisMax'
>;

const RANGOS = [
  { min: 'cuadrosMin', max: 'cuadrosMax', tipo: 'DIAGNOSTICO', campo: 'numeroCuadros' },
  { min: 'kgMin', max: 'kgMax', tipo: 'COSECHA', campo: 'cantidadKg' },
  { min: 'dosisMin', max: 'dosisMax', tipo: 'SANIDAD', campo: 'dosis' },
] as const;

/** ¿El filtro trae algún límite numérico? Decide si la consulta filtra en memoria. */
export function tieneFiltroNumerico(f: Partial<LimitesNumericos>): boolean {
  return RANGOS.some((r) => f[r.min] !== undefined || f[r.max] !== undefined);
}

/**
 * ¿Cumple el registro todos los límites numéricos del filtro? Un límite de un
 * dato que el tipo no tiene (cuadros en una cosecha) excluye el registro.
 */
export function cumpleFiltroNumerico(
  valores: ValoresRegistro,
  f: Partial<LimitesNumericos>,
): boolean {
  for (const rango of RANGOS) {
    const min = f[rango.min];
    const max = f[rango.max];
    if (min === undefined && max === undefined) continue;
    if (valores.tipo !== rango.tipo) return false;
    const valor = (valores as unknown as Record<string, number>)[rango.campo];
    if (typeof valor !== 'number') return false;
    if (min !== undefined && valor < min) return false;
    if (max !== undefined && valor > max) return false;
  }
  return true;
}
