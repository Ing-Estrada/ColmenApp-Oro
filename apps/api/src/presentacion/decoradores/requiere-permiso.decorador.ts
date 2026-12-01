import { SetMetadata } from '@nestjs/common';
import type { Permiso } from '@colmenapp/shared';

export const CLAVE_PERMISO = 'colmenapp:permiso';

/**
 * Declara el permiso que exige una ruta.
 *
 * Los permisos están definidos en `packages/shared` y se verifican siempre en
 * el servidor (RNF-04): la interfaz oculta lo que el rol no puede hacer, pero
 * ocultar no es autorizar.
 */
export const RequierePermiso = (permiso: Permiso) => SetMetadata(CLAVE_PERMISO, permiso);
