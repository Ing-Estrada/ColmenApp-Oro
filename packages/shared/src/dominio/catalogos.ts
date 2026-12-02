/**
 * Catálogos de dominio apícola.
 *
 * Los valores provienen literalmente de la tabla 7 del formulario de
 * levantamiento de requerimientos (2026-12-01). Se modelan como uniones de
 * cadenas constantes —y no como texto libre— por dos razones:
 *
 *  1. RNF-01 (usabilidad con guantes): la interfaz de campo presenta opciones
 *     tocables en lugar de un teclado.
 *  2. RF-05 (reportes): los filtros numéricos y las comparaciones entre
 *     colmenas exigen valores normalizados.
 *
 * `etiqueta` es el texto que ve el apicultor; la clave es el valor persistido.
 * Cambiar una clave es un cambio incompatible y requiere migración de datos.
 */

export const ESTADOS_CAMARA_CRIA = ['BUENO', 'REGULAR', 'MALO', 'BLOQUEO'] as const;
export type EstadoCamaraCria = (typeof ESTADOS_CAMARA_CRIA)[number];

export const POSTURAS = [
  'BUENA_POSTURA',
  'BLOQUEADA',
  'SIN_RESERVAS_MIEL',
  'CON_PAN_DE_ABEJA',
] as const;
export type Postura = (typeof POSTURAS)[number];

export const TEMPERAMENTOS = ['NOBLE', 'DEFENSIVO', 'ALTAMENTE_DEFENSIVO'] as const;
export type Temperamento = (typeof TEMPERAMENTOS)[number];

export const NIVELES_RESERVA_MIEL = ['ABUNDANTE', 'SUFICIENTE', 'ESCASA', 'NULA'] as const;
export type NivelReservaMiel = (typeof NIVELES_RESERVA_MIEL)[number];

export const PRODUCTOS_COSECHA = ['MIEL', 'POLEN', 'PROPOLEO'] as const;
export type ProductoCosecha = (typeof PRODUCTOS_COSECHA)[number];

export const TIPOS_MIEL = ['MONOFLORAL', 'MULTIFLORAL', 'ALTA_MONTANA'] as const;
export type TipoMiel = (typeof TIPOS_MIEL)[number];

export const UNIDADES_DOSIS = ['KG', 'GR', 'ML'] as const;
export type UnidadDosis = (typeof UNIDADES_DOSIS)[number];

export const ROLES = ['REGISTRADOR', 'ADMINISTRADOR'] as const;
export type Rol = (typeof ROLES)[number];

export const TIPOS_REGISTRO = ['DIAGNOSTICO', 'COSECHA', 'SANIDAD'] as const;
export type TipoRegistro = (typeof TIPOS_REGISTRO)[number];

export const ESTADOS_TAREA = ['PENDIENTE', 'EN_CURSO', 'COMPLETADA', 'CANCELADA'] as const;
export type EstadoTarea = (typeof ESTADOS_TAREA)[number];

/**
 * Estado de una colmena (RF-14). Una colmena no se borra nunca: sus registros
 * la referencian. `PERDIDA` y `TRASLADADA` la retiran del catálogo de campo
 * sin tocar su historial.
 */
export const ESTADOS_COLMENA = [
  'ACTIVA',
  'DEBIL',
  'EN_RECUPERACION',
  'PERDIDA',
  'TRASLADADA',
] as const;
export type EstadoColmena = (typeof ESTADOS_COLMENA)[number];

/** Estados con los que la colmena deja de aparecer en el dispositivo de campo. */
export const ESTADOS_COLMENA_RETIRADA: readonly EstadoColmena[] = ['PERDIDA', 'TRASLADADA'];

/** Etiquetas en español para la interfaz. El sistema es monolingüe (RNF-12). */
export const ETIQUETAS = {
  estadoCamaraCria: {
    BUENO: 'Bueno',
    REGULAR: 'Regular',
    MALO: 'Malo',
    BLOQUEO: 'Bloqueo',
  },
  postura: {
    BUENA_POSTURA: 'Buena postura',
    BLOQUEADA: 'Bloqueada',
    SIN_RESERVAS_MIEL: 'Sin reservas de miel',
    CON_PAN_DE_ABEJA: 'Con pan de abeja',
  },
  temperamento: {
    NOBLE: 'Noble',
    DEFENSIVO: 'Defensivo',
    ALTAMENTE_DEFENSIVO: 'Altamente defensivo',
  },
  nivelReservaMiel: {
    ABUNDANTE: 'Abundante',
    SUFICIENTE: 'Suficiente',
    ESCASA: 'Escasa',
    NULA: 'Nula',
  },
  productoCosecha: { MIEL: 'Miel', POLEN: 'Polen', PROPOLEO: 'Propóleo' },
  tipoMiel: {
    MONOFLORAL: 'Monofloral',
    MULTIFLORAL: 'Multifloral',
    ALTA_MONTANA: 'De alta montaña',
  },
  unidadDosis: { KG: 'kg', GR: 'g', ML: 'ml' },
  rol: { REGISTRADOR: 'Apicultor registrador', ADMINISTRADOR: 'Apicultor administrador' },
  tipoRegistro: {
    DIAGNOSTICO: 'Diagnóstico',
    COSECHA: 'Cosecha',
    SANIDAD: 'Sanidad y nutrición',
  },
  estadoTarea: {
    PENDIENTE: 'Pendiente',
    EN_CURSO: 'En curso',
    COMPLETADA: 'Completada',
    CANCELADA: 'Cancelada',
  },
  estadoColmena: {
    ACTIVA: 'Activa',
    DEBIL: 'Débil',
    EN_RECUPERACION: 'En recuperación',
    PERDIDA: 'Perdida',
    TRASLADADA: 'Trasladada',
  },
} as const satisfies Record<string, Record<string, string>>;

/**
 * Límites operativos declarados por el cliente.
 * Sección 8 del formulario: 7 usuarios concurrentes y crecimiento previsto a
 * 200 colmenas en dos años. Se usan para dimensionar paginación y validaciones.
 */
export const LIMITES = {
  colmenasPorApiario: 12, // el cliente opera entre 8 y 10 para no saturar la zona
  colmenasPrevistas: 200,
  usuariosConcurrentes: 7,
  diasEntreVisitas: 20,
  retencionDatosMeses: 12,
  paginaMaxima: 200,
} as const;
