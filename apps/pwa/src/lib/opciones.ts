/**
 * Opciones frecuentes para tocar en lugar de escribir (RNF-01). Las usan los
 * formularios de registro y el de corrección (RF-07), que deben ofrecer
 * exactamente las mismas.
 */

/** Faltantes frecuentes: alimentan el cálculo de materiales (objetivo 1 del cliente). */
export const FALTANTES = [
  'Cera estampada',
  'Cuadros',
  'Alza',
  'Tapa',
  'Piso',
  'Excluidor de reina',
  'Alimentador',
  'Reina',
  'Núcleo',
  'Vitaminas',
] as const;

/** Productos de sanidad y nutrición frecuentes. */
export const PRODUCTOS_SANIDAD = [
  'Ácido oxálico',
  'Ácido fórmico',
  'Timol',
  'Jarabe de azúcar',
  'Torta proteica',
  'Vitaminas',
] as const;

/** Enfermedades y motivos de aplicación frecuentes. */
export const MOTIVOS_SANIDAD = [
  'Varroa',
  'Nosemosis',
  'Loque',
  'Polilla de la cera',
  'Alimentación de sostenimiento',
  'Alimentación de estímulo',
] as const;

/** Motivos de corrección frecuentes (RF-07). */
export const MOTIVOS_CORRECCION = [
  'Toqué la opción equivocada',
  'Conté o pesé mal',
  'Faltó anotar un dato',
  'Revisé de nuevo la colmena',
] as const;
