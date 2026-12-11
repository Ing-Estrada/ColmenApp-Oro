import { z } from 'zod';
import { ROLES } from './catalogos.js';

/**
 * Contratos de autenticación y autorización (RF-06, RNF-04 a RNF-07).
 *
 * El cliente no requiere registro público: los usuarios son creados por el
 * Apicultor Administrador. Por eso no existe un esquema de autoregistro.
 */

/**
 * Política de contraseña alineada con la guía del NIST SP 800-63B: se prioriza
 * la longitud sobre la composición obligatoria de caracteres, porque las reglas
 * de complejidad empujan a los usuarios a patrones predecibles. Doce caracteres
 * es el mínimo; no se imponen símbolos obligatorios.
 */
export const esquemaContrasena = z
  .string()
  .min(12, 'La contraseña debe tener al menos 12 caracteres')
  .max(128, 'La contraseña no puede exceder 128 caracteres')
  .refine((v) => v.trim().length === v.length, {
    message: 'La contraseña no puede empezar ni terminar con espacios',
  });

export const esquemaCredenciales = z.object({
  usuario: z
    .string()
    .trim()
    .min(3)
    .max(40)
    .regex(/^[a-z0-9._-]+$/, 'El usuario admite minúsculas, números, punto, guion y guion bajo'),
  contrasena: z.string().min(1, 'Ingrese su contraseña'),
});

export type Credenciales = z.infer<typeof esquemaCredenciales>;

export const esquemaCrearUsuario = z.object({
  usuario: esquemaCredenciales.shape.usuario,
  nombreCompleto: z.string().trim().min(3).max(120),
  rol: z.enum(ROLES),
  contrasena: esquemaContrasena,
  /** Opcional: el formulario reporta teléfonos de contacto de la asociación. */
  telefono: z
    .string()
    .trim()
    .regex(/^[0-9]{7,15}$/, 'El teléfono debe contener entre 7 y 15 dígitos')
    .optional(),
});

export type CrearUsuario = z.infer<typeof esquemaCrearUsuario>;

export const esquemaCambiarContrasena = z
  .object({
    contrasenaActual: z.string().min(1),
    contrasenaNueva: esquemaContrasena,
  })
  .refine((v) => v.contrasenaActual !== v.contrasenaNueva, {
    path: ['contrasenaNueva'],
    message: 'La contraseña nueva debe ser distinta de la actual',
  });

export type CambiarContrasena = z.infer<typeof esquemaCambiarContrasena>;

/**
 * Contenido del token de acceso. Se mantiene mínimo a propósito: el token viaja
 * en cada petición y no debe transportar datos que puedan quedar obsoletos ni
 * información que no sea estrictamente necesaria para autorizar.
 */
export const esquemaTokenAcceso = z.object({
  sub: z.string().uuid(),
  rol: z.enum(ROLES),
  /** Versión de la sesión; al rotarla se invalidan los tokens emitidos antes. */
  sv: z.number().int().nonnegative(),
});

export type TokenAcceso = z.infer<typeof esquemaTokenAcceso>;

/**
 * Respuesta de inicio de sesión y de refresco.
 *
 * No incluye el token de refresco: viaja en una cookie `HttpOnly` que el
 * código de la página no puede leer, de modo que un script inyectado no puede
 * robarlo. Ver `docs/04-seguridad-y-privacidad.md`, sección 7.
 */
export const esquemaSesion = z.object({
  tokenAcceso: z.string(),
  /** Marca temporal (ms) en que caduca el token de acceso. */
  expiraEn: z.number().int().positive(),
  usuario: z.object({
    id: z.string().uuid(),
    usuario: z.string(),
    nombreCompleto: z.string(),
    rol: z.enum(ROLES),
    autorizacionDatosVigente: z.boolean(),
  }),
});

export type Sesion = z.infer<typeof esquemaSesion>;

/**
 * Matriz de permisos. Deriva literalmente de la tabla 3 del formulario:
 *
 *  - Apicultor Registrador: registra observaciones del apiario asignado y no
 *    puede modificar lo anotado en una visita previa.
 *  - Apicultor Administrador: revisa las anotaciones del registrador y tampoco
 *    puede modificarlas; además programa actividades y exporta información.
 *
 * Ninguno de los dos roles tiene permiso de modificación o borrado de
 * registros: la inmutabilidad es una regla de negocio, no una omisión.
 */
export const PERMISOS = {
  'registro:crear': ['REGISTRADOR'],
  // Tabla 6, fila 1: en la visita inicial el registrador marca las colmenas.
  'colmena:marcar-en-campo': ['REGISTRADOR'],
  'registro:leer': ['REGISTRADOR', 'ADMINISTRADOR'],
  'registro:enmendar': ['REGISTRADOR'],
  'registro:modificar': [],
  'registro:eliminar': [],
  'reporte:generar': ['ADMINISTRADOR'],
  'reporte:exportar': ['ADMINISTRADOR'],
  'tarea:programar': ['ADMINISTRADOR'],
  'tarea:consultar': ['REGISTRADOR', 'ADMINISTRADOR'],
  'apiario:administrar': ['ADMINISTRADOR'],
  'colmena:administrar': ['ADMINISTRADOR'],
  'usuario:administrar': ['ADMINISTRADOR'],
  'auditoria:consultar': ['ADMINISTRADOR'],
} as const satisfies Record<string, readonly (typeof ROLES)[number][]>;

export type Permiso = keyof typeof PERMISOS;

export function rolTienePermiso(rol: (typeof ROLES)[number], permiso: Permiso): boolean {
  return (PERMISOS[permiso] as readonly string[]).includes(rol);
}
