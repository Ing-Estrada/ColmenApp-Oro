import { type ExecutionContext, UnauthorizedException, createParamDecorator } from '@nestjs/common';
import type { UsuarioSesion } from '@colmenapp/shared';
import type { PeticionAutenticada } from '../peticion';

/** Inyecta el usuario autenticado que dejó la guarda de autenticación. */
export const UsuarioActual = createParamDecorator(
  (_dato: unknown, contexto: ExecutionContext): UsuarioSesion => {
    const usuario = contexto.switchToHttp().getRequest<PeticionAutenticada>().usuario;
    if (!usuario) throw new UnauthorizedException('Debe iniciar sesión para realizar esta acción.');
    return usuario;
  },
);
