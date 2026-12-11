import { z } from 'zod';
import { ESTADOS_COLMENA, ROLES } from './catalogos.js';

/**
 * Administración de apiarios, colmenas (RF-14) y usuarios (RF-15).
 *
 * Nada de esto se borra: los registros de campo referencian apiarios,
 * colmenas y usuarios, y el historial debe seguir completo. Un apiario se
 * desactiva, una colmena pasa a `PERDIDA` o `TRASLADADA` y un usuario se
 * desactiva; en los tres casos desaparecen del trabajo diario sin perder la
 * trazabilidad que el cliente pidió.
 *
 * Los campos opcionales admiten `null` al actualizar, para poder vaciarlos.
 */

const textoOpcional = (max: number) => z.string().trim().min(1).max(max).nullable().optional();

const latitud = z.number().min(-90).max(90).nullable().optional();
const longitud = z.number().min(-180).max(180).nullable().optional();

/** Fecha de calendario «AAAA-MM-DD». */
const fechaCalendario = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Indique la fecha con el formato AAAA-MM-DD');

function coordenadasCompletas(v: {
  latitud?: number | null | undefined;
  longitud?: number | null | undefined;
}): boolean {
  const conLatitud = v.latitud !== undefined && v.latitud !== null;
  const conLongitud = v.longitud !== undefined && v.longitud !== null;
  return conLatitud === conLongitud;
}

const MENSAJE_COORDENADAS = {
  path: ['latitud'],
  message: 'Indique la latitud y la longitud juntas, o ninguna de las dos',
};

// ─── Apiarios ────────────────────────────────────────────────────────────────

const camposApiario = {
  nombre: z
    .string()
    .trim()
    .min(2, 'El nombre del apiario debe tener al menos 2 caracteres')
    .max(120),
  vereda: textoOpcional(120),
  municipio: z.string().trim().min(2).max(120),
  departamento: z.string().trim().min(2).max(120),
  latitud,
  longitud,
  altitudMetros: z.number().int().min(0).max(6_000).nullable().optional(),
  notas: textoOpcional(2_000),
};

export const esquemaCrearApiario = z
  .object({
    ...camposApiario,
    municipio: camposApiario.municipio.default('La Argentina'),
    departamento: camposApiario.departamento.default('Huila'),
  })
  .refine(coordenadasCompletas, MENSAJE_COORDENADAS);

export type CrearApiario = z.infer<typeof esquemaCrearApiario>;

export const esquemaActualizarApiario = z
  .object({ ...camposApiario, activo: z.boolean() })
  .partial()
  .refine(coordenadasCompletas, MENSAJE_COORDENADAS);

export type ActualizarApiario = z.infer<typeof esquemaActualizarApiario>;

// ─── Colmenas ────────────────────────────────────────────────────────────────

/**
 * Código rotulado físicamente en la colmena. Se guarda en mayúsculas para que
 * «bo-01» y «BO-01» no sean dos colmenas distintas.
 */
export const esquemaCodigoColmena = z
  .string()
  .trim()
  .min(1, 'Indique el código rotulado en la colmena')
  .max(30, 'El código no puede superar 30 caracteres')
  .regex(
    /^[A-Za-z0-9][A-Za-z0-9 ._-]*$/,
    'El código admite letras, números, espacio, punto y guion',
  )
  .transform((v) => v.toUpperCase());

const camposColmena = {
  codigo: esquemaCodigoColmena,
  apiarioId: z.string().uuid('Elija el apiario'),
  estado: z.enum(ESTADOS_COLMENA),
  instaladaEn: fechaCalendario.nullable().optional(),
  origen: textoOpcional(120),
  notas: textoOpcional(2_000),
  latitud,
  longitud,
};

export const esquemaCrearColmena = z
  .object({ ...camposColmena, estado: camposColmena.estado.default('ACTIVA') })
  .refine(coordenadasCompletas, MENSAJE_COORDENADAS);

export type CrearColmena = z.infer<typeof esquemaCrearColmena>;

export const esquemaActualizarColmena = z
  .object(camposColmena)
  .partial()
  .refine(coordenadasCompletas, MENSAJE_COORDENADAS);

export type ActualizarColmena = z.infer<typeof esquemaActualizarColmena>;

export const esquemaFiltroColmenas = z.object({
  apiarioId: z.string().uuid().optional(),
});

/**
 * Carga inicial desde Excel (RF-14). El archivo viaja en base64 dentro del
 * JSON: es pequeño (dos apiarios, decenas de filas) y así la API no necesita
 * un manejador de formularios multiparte. Sin `confirmar` solo se revisa y se
 * devuelve la vista previa; con `confirmar` se crea todo o nada.
 */
export const esquemaImportarColmenas = z.object({
  nombreArchivo: z.string().trim().min(1).max(200),
  /** 1,5 MB de archivo son ~2 MB en base64, el tope del cuerpo de la API. */
  contenidoBase64: z.string().min(1).max(2_000_000, 'El archivo supera 1,5 MB'),
  confirmar: z.boolean().default(false),
});

export type ImportarColmenas = z.infer<typeof esquemaImportarColmenas>;

/** Encabezados que reconoce la importación, en el orden de la plantilla. */
export const COLUMNAS_IMPORTACION = [
  'Apiario',
  'Código',
  'Estado',
  'Fecha de instalación',
  'Origen',
  'Notas',
] as const;

// ─── Usuarios ────────────────────────────────────────────────────────────────

export const esquemaActualizarUsuario = z
  .object({
    nombreCompleto: z.string().trim().min(3).max(120),
    telefono: z
      .string()
      .trim()
      .regex(/^[0-9]{7,15}$/, 'El teléfono debe contener entre 7 y 15 dígitos')
      .nullable(),
    rol: z.enum(ROLES),
    activo: z.boolean(),
  })
  .partial();

export type ActualizarUsuario = z.infer<typeof esquemaActualizarUsuario>;
