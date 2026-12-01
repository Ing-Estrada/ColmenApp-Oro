import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { type Permiso, PERMISOS, rolTienePermiso } from '@colmenapp/shared';
import { CLAVE_PERMISO } from '../decoradores/requiere-permiso.decorador';

/**
 * Guarda de autorización por permiso (RNF-04).
 *
 * Nota sobre los permisos sin rol asignado: `registro:modificar` y
 * `registro:eliminar` tienen la lista de roles vacía a propósito. No es una
 * configuración pendiente de completar, es la regla de negocio de la tabla 3
 * del formulario de levantamiento: ningún rol puede alterar una observación de
 * una visita previa. Si una ruta llegara a exigir uno de esos permisos, esta
 * guarda la rechaza para todos y deja constancia de que algo se declaró mal.
 */
@Injectable()
export class PermisosGuarda implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(contexto: ExecutionContext): boolean {
    const permiso = this.reflector.getAllAndOverride<Permiso | undefined>(CLAVE_PERMISO, [
      contexto.getHandler(),
      contexto.getClass(),
    ]);

    // Una ruta sin permiso declarado es pública por decisión explícita del
    // decorador @Publica, no por omisión: el guardado de autenticación corre antes.
    if (!permiso) return true;

    const peticion = contexto.switchToHttp().getRequest<{ usuario?: { rol: string } }>();
    const usuario = peticion.usuario;

    if (!usuario) {
      throw new UnauthorizedException('Debe iniciar sesión para realizar esta acción.');
    }

    if (PERMISOS[permiso].length === 0) {
      throw new ForbiddenException(
        'Esta operación no está permitida para ningún rol. ' +
          'Los registros de una visita previa no se modifican: registre una enmienda.',
      );
    }

    if (!rolTienePermiso(usuario.rol as 'REGISTRADOR' | 'ADMINISTRADOR', permiso)) {
      throw new ForbiddenException('Su rol no tiene permiso para realizar esta acción.');
    }

    return true;
  }
}
