import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { TokensServicio } from '../../infraestructura/autenticacion/tokens.servicio';
import { PrismaServicio } from '../../infraestructura/prisma/prisma.servicio';
import { CLAVE_PUBLICA } from '../decoradores/publica.decorador';
import { type PeticionAutenticada, extraerBearer } from '../peticion';

/**
 * Guarda de autenticación global. Corre antes de `PermisosGuarda`.
 *
 * Además de verificar la firma, consulta el usuario en cada petición para
 * comprobar que sigue activo y que la versión de sesión del token coincide.
 * Con 7 usuarios el costo es despreciable, y a cambio el administrador puede
 * cerrar a distancia la sesión de un teléfono perdido (docs/04, sección 7).
 */
@Injectable()
export class AutenticacionGuarda implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokensServicio,
    private readonly prisma: PrismaServicio,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const publica = this.reflector.getAllAndOverride<boolean | undefined>(CLAVE_PUBLICA, [
      contexto.getHandler(),
      contexto.getClass(),
    ]);
    if (publica) return true;

    const peticion = contexto.switchToHttp().getRequest<PeticionAutenticada>();
    const token = extraerBearer(peticion.headers.authorization);
    if (!token) throw new UnauthorizedException('Debe iniciar sesión para realizar esta acción.');

    const contenido = this.tokens.verificarAcceso(token);
    if (!contenido) throw new UnauthorizedException('Su sesión expiró. Vuelva a ingresar.');

    const usuario = await this.prisma.usuario.findUnique({
      where: { id: contenido.sub },
      select: {
        id: true,
        usuario: true,
        nombreCompleto: true,
        rol: true,
        activo: true,
        versionSesion: true,
      },
    });

    if (!usuario || !usuario.activo || usuario.versionSesion !== contenido.sv) {
      throw new UnauthorizedException('Su sesión ya no es válida. Vuelva a ingresar.');
    }

    peticion.usuario = {
      id: usuario.id,
      usuario: usuario.usuario,
      nombreCompleto: usuario.nombreCompleto,
      rol: usuario.rol,
    };
    return true;
  }
}
