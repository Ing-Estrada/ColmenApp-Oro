/**
 * Filtros por cantidades del panel de registros (RF-J). Los nombres de los
 * parámetros son los de `esquemaFiltroRegistros` en `packages/shared`.
 */

/** RF-J · Rangos numéricos: mínimo y máximo de cada cantidad registrada. */
export const RANGOS = [
  { clave: 'cuadros', etiqueta: 'Cuadros con cría', unidad: 'cuadros', tipo: 'DIAGNOSTICO' },
  { clave: 'kg', etiqueta: 'Cantidad cosechada', unidad: 'kg', tipo: 'COSECHA' },
  { clave: 'dosis', etiqueta: 'Dosis aplicada', unidad: 'unidades', tipo: 'SANIDAD' },
] as const;
export type ClaveRango = (typeof RANGOS)[number]['clave'];
export type Rangos = Record<`${ClaveRango}${'Min' | 'Max'}`, string>;

export const RANGOS_VACIOS: Rangos = {
  cuadrosMin: '',
  cuadrosMax: '',
  kgMin: '',
  kgMax: '',
  dosisMin: '',
  dosisMax: '',
};

const normalizar = (v: string) => v.trim().replace(',', '.');

/** Errores de los rangos por clave, en el español del administrador. */
export function validarRangos(f: Rangos): Partial<Record<ClaveRango, string>> {
  const errores: Partial<Record<ClaveRango, string>> = {};
  for (const r of RANGOS) {
    const crudoMin = normalizar(f[`${r.clave}Min`]);
    const crudoMax = normalizar(f[`${r.clave}Max`]);
    const min = crudoMin === '' ? null : Number(crudoMin);
    const max = crudoMax === '' ? null : Number(crudoMax);
    if ((min !== null && !(min >= 0)) || (max !== null && !(max >= 0))) {
      errores[r.clave] = 'Escriba números iguales o mayores que cero.';
    } else if (min !== null && max !== null && min > max) {
      errores[r.clave] = 'El mínimo no puede ser mayor que el máximo.';
    }
  }
  return errores;
}

export const rangosActivos = (f: Rangos) => Object.values(f).filter((v) => v.trim() !== '').length;

/** Solo los extremos escritos, con coma decimal convertida a punto. */
export function parametrosRango(f: Rangos): Partial<Rangos> {
  return Object.fromEntries(
    (Object.keys(RANGOS_VACIOS) as (keyof Rangos)[])
      .filter((k) => f[k].trim() !== '')
      .map((k) => [k, normalizar(f[k])]),
  );
}
