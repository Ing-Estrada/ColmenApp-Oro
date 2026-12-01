import { SetMetadata } from '@nestjs/common';

export const CLAVE_PUBLICA = 'colmenapp:publica';

/**
 * Marca una ruta como accesible sin sesión.
 *
 * Toda ruta exige autenticación por defecto; ser pública es una decisión
 * explícita y visible en el controlador, nunca una omisión.
 */
export const Publica = () => SetMetadata(CLAVE_PUBLICA, true);
