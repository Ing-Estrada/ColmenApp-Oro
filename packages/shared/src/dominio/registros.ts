import { z } from 'zod';
import type { ProductoCosecha, TipoMiel } from './catalogos.js';
import {
  ESTADOS_CAMARA_CRIA,
  LIMITES,
  NIVELES_RESERVA_MIEL,
  POSTURAS,
  PRODUCTOS_COSECHA,
  TEMPERAMENTOS,
  TIPOS_MIEL,
  UNIDADES_DOSIS,
} from './catalogos.js';
import { esquemaCoordenadas } from './geolocalizacion.js';

/**
 * Contratos de los tres registros de campo (RF-01, RF-02, RF-03).
 *
 * Estos esquemas son la única fuente de verdad: la PWA los usa para validar el
 * formulario antes de guardar en IndexedDB y la API los usa para validar la
 * petición antes de persistir. Un cambio aquí se propaga a ambos extremos en
 * tiempo de compilación.
 */

/** Texto corto obligatorio, sin espacios sobrantes. */
const textoCorto = (max: number) => z.string().trim().min(1).max(max);

/**
 * Identificador generado en el dispositivo. Habilita la sincronización
 * idempotente: si la red falla y el cliente reintenta, el servidor reconoce el
 * mismo identificador y no duplica el registro (RNF-02).
 */
export const esquemaIdCliente = z.string().uuid({
  message: 'El identificador del registro debe ser un UUID generado en el dispositivo',
});

/**
 * Fecha del evento en campo. Se acepta hasta 24 horas en el futuro para
 * tolerar relojes de dispositivo desajustados, pero no más: un registro con
 * fecha futura distorsiona los reportes bimensuales.
 */
export const esquemaFechaEvento = z
  .string()
  .datetime({ offset: true })
  .refine((valor) => new Date(valor).getTime() <= Date.now() + 86_400_000, {
    message: 'La fecha de la visita no puede estar más de un día en el futuro',
  });

/** Campos comunes a todo registro de campo. */
const baseRegistro = z.object({
  idCliente: esquemaIdCliente,
  colmenaId: z.string().uuid(),
  fechaEvento: esquemaFechaEvento,
  coordenadas: esquemaCoordenadas.optional(),
  /** Momento en que el dispositivo guardó el dato localmente, para auditoría. */
  capturadoEn: z.string().datetime({ offset: true }),
  /**
   * Apicultor que acompañó la visita (tabla 6 del formulario: «Visita
   * realizada por» y «Realizado por»; tabla 13, situación 1: «visita de
   * diagnóstico con otro apicultor»). Quien registra ya queda asentado con
   * su usuario; aquí va el nombre de la otra persona, si la hubo.
   */
  acompanante: z
    .string()
    .trim()
    .max(120, 'El nombre del acompañante no puede superar 120 caracteres')
    .optional(),
});

// ─── RF-01 · Visita de diagnóstico ───────────────────────────────────────────

/**
 * Campos propios de cada tipo. Se exportan para que la enmienda (RF-07)
 * valide un valor corregido con exactamente la misma regla que el original.
 */
export const camposDiagnostico = {
  estadoCamaraCria: z.enum(ESTADOS_CAMARA_CRIA),
  numeroCuadros: z
    .number()
    .int('El número de cuadros debe ser un entero')
    .min(0)
    .max(40, 'Un número de cuadros superior a 40 sugiere un error de digitación'),
  postura: z.enum(POSTURAS),
  reservasMiel: z.enum(NIVELES_RESERVA_MIEL),
  temperamento: z.enum(TEMPERAMENTOS),
  /** Se usa para anotar faltantes de la colmena, según indicó el cliente. */
  notas: z.string().trim().max(2_000).optional(),
  /** Elementos ausentes detectados en la revisión (tapa, piso, alza, cuadros). */
  faltantes: z.array(textoCorto(80)).max(20).optional(),
};

export const esquemaRegistroDiagnostico = baseRegistro.extend({
  tipo: z.literal('DIAGNOSTICO'),
  ...camposDiagnostico,
});

export type RegistroDiagnostico = z.infer<typeof esquemaRegistroDiagnostico>;

// ─── RF-02 · Cosecha ─────────────────────────────────────────────────────────

export const camposCosecha = {
  producto: z.enum(PRODUCTOS_COSECHA),
  cantidadKg: z
    .number()
    .positive('La cantidad cosechada debe ser mayor que cero')
    .max(100, 'Una cosecha superior a 100 kg por colmena sugiere un error de digitación'),
  /** Solo aplica a miel; la regla cruzada lo exige y lo prohíbe según el producto. */
  tipoMiel: z.enum(TIPOS_MIEL).optional(),
  notas: z.string().trim().max(1_000).optional(),
};

const formaRegistroCosecha = baseRegistro.extend({
  tipo: z.literal('COSECHA'),
  ...camposCosecha,
});

/**
 * Regla cruzada producto/tipo de miel.
 *
 * Se define como función reutilizable y no como `.superRefine()` encadenado al
 * objeto, porque `z.discriminatedUnion` solo admite `ZodObject`: encadenar el
 * refinamiento obligaría a desenvolver el esquema con `innerType()` al armar la
 * unión y la regla quedaría silenciosamente desactivada en ese camino de
 * validación, que es justamente el que usan la cola de sincronización y la API.
 */
export function validarReglaTipoMiel(
  valor: { producto: ProductoCosecha; tipoMiel?: TipoMiel | null | undefined },
  ctx: z.RefinementCtx,
): void {
  if (valor.producto === 'MIEL' && !valor.tipoMiel) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['tipoMiel'],
      message: 'Indique el tipo de miel cosechada',
    });
  }
  if (valor.producto !== 'MIEL' && valor.tipoMiel) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['tipoMiel'],
      message: 'El tipo de miel solo aplica cuando el producto cosechado es miel',
    });
  }
}

export const esquemaRegistroCosecha = formaRegistroCosecha.superRefine(validarReglaTipoMiel);

export type RegistroCosecha = z.infer<typeof formaRegistroCosecha>;

// ─── RF-03 · Sanidad y nutrición ─────────────────────────────────────────────

export const camposSanidad = {
  productoAplicado: textoCorto(120),
  /** Enfermedad, plaga o motivo nutricional que justifica la aplicación. */
  motivo: textoCorto(200),
  dosis: z.number().positive('La dosis debe ser mayor que cero').max(100_000),
  unidadDosis: z.enum(UNIDADES_DOSIS),
  /**
   * Días de retiro antes de poder cosechar. Dato sanitario relevante para la
   * inocuidad del producto final y para el objetivo 3 del cliente (calidad).
   */
  diasRetiro: z.number().int().min(0).max(365).optional(),
  notas: z.string().trim().max(1_000).optional(),
};

export const esquemaRegistroSanidad = baseRegistro.extend({
  tipo: z.literal('SANIDAD'),
  ...camposSanidad,
});

export type RegistroSanidad = z.infer<typeof esquemaRegistroSanidad>;

// ─── Unión discriminada ──────────────────────────────────────────────────────

export const esquemaRegistroCampo = z
  .discriminatedUnion('tipo', [
    esquemaRegistroDiagnostico,
    formaRegistroCosecha,
    esquemaRegistroSanidad,
  ])
  .superRefine((valor, ctx) => {
    // La unión resuelve la forma por el discriminante; las reglas que cruzan
    // campos de una sola variante se aplican aquí para que ningún camino de
    // validación las omita.
    if (valor.tipo === 'COSECHA') validarReglaTipoMiel(valor, ctx);
  });

export type RegistroCampo = z.infer<typeof esquemaRegistroCampo>;

// ─── RF-04 · Consulta y filtrado ─────────────────────────────────────────────

/** Límite numérico opcional de un filtro; llega como texto en la URL. */
const numeroFiltro = z.coerce
  .number({ invalid_type_error: 'El límite debe ser un número' })
  .min(0, 'El límite no puede ser negativo')
  .max(100_000)
  .optional();

export const esquemaFiltroRegistros = z.object({
  apiarioId: z.string().uuid().optional(),
  colmenaId: z.string().uuid().optional(),
  tipo: z.enum(['DIAGNOSTICO', 'COSECHA', 'SANIDAD']).optional(),
  desde: z.string().datetime({ offset: true }).optional(),
  hasta: z.string().datetime({ offset: true }).optional(),
  registradoPorId: z.string().uuid().optional(),
  /**
   * Filtros numéricos (tabla 13, situación 2: «filtrar información numérica
   * de las colmenas»). Se aplican sobre el valor VIGENTE, con las
   * correcciones incluidas, y cada uno restringe al tipo que tiene ese dato.
   */
  cuadrosMin: numeroFiltro,
  cuadrosMax: numeroFiltro,
  kgMin: numeroFiltro,
  kgMax: numeroFiltro,
  dosisMin: numeroFiltro,
  dosisMax: numeroFiltro,
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(LIMITES.paginaMaxima).default(50),
  orden: z.enum(['fechaEvento', 'creadoEn']).default('fechaEvento'),
  direccion: z.enum(['asc', 'desc']).default('desc'),
});

export type FiltroRegistros = z.infer<typeof esquemaFiltroRegistros>;
