import { SetMetadata } from '@nestjs/common';

export const CLAVE_PUBLICA = 'colmenapp:publica';

/**
 * Marca una ruta como accesible sin sesión.
 *
 * Toda ruta exige autenticación por defecto; ser pública es una decisión
 * explícita y visible en el controlador, nunca una omisión.
 */
export const Publica = () => SetMetadata(CLAVE_PUBLICA, true);

export const CLAVE_SIN_AUTORIZACION_DATOS = 'colmenapp:sin-autorizacion-datos';

/**
 * Marca una ruta que se puede usar antes de aceptar la autorización de datos
 * personales: ver el propio perfil, aceptarla, cambiar la contraseña y salir.
 * Todas las demás la exigen (Ley 1581, art. 9: autorización previa).
 */
export const SinAutorizacionDatos = () => SetMetadata(CLAVE_SIN_AUTORIZACION_DATOS, true);
