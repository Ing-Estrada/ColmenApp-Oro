import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import {
  type ActualizarUsuario,
  type ContrasenaTemporalVista,
  type CrearUsuario,
  type UsuarioAdminVista,
  type UsuarioSesion,
  esquemaActualizarUsuario,
  esquemaCrearUsuario,
} from '@colmenapp/shared';
import { UsuariosServicio } from '../../aplicacion/usuarios/usuarios.servicio';
import { ZodValidacionPipe } from '../../comun/zod-validacion.pipe';
import { RequierePermiso } from '../decoradores/requiere-permiso.decorador';
import { UsuarioActual } from '../decoradores/usuario-actual.decorador';
import { contextoDe } from '../peticion';

/**
 * Administración de usuarios (RF-15). Sin DELETE: el usuario figura como
 * autor de registros inmutables; se desactiva.
 */
@ApiTags('Administración')
@ApiBearerAuth()
@Controller('usuarios')
export class UsuariosControlador {
  constructor(private readonly usuarios: UsuariosServicio) {}

  @Get()
  @RequierePermiso('usuario:administrar')
  listar(): Promise<UsuarioAdminVista[]> {
    return this.usuarios.listar();
  }

  @Post()
  @RequierePermiso('usuario:administrar')
  crear(
    @Body(new ZodValidacionPipe(esquemaCrearUsuario)) datos: CrearUsuario,
    @UsuarioActual() usuario: UsuarioSesion,
    @Req() peticion: Request,
  ): Promise<UsuarioAdminVista> {
    return this.usuarios.crear(datos, usuario, contextoDe(peticion));
  }

  @Patch(':id')
  @RequierePermiso('usuario:administrar')
  actualizar(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidacionPipe(esquemaActualizarUsuario)) datos: ActualizarUsuario,
    @UsuarioActual() usuario: UsuarioSesion,
    @Req() peticion: Request,
  ): Promise<UsuarioAdminVista> {
    return this.usuarios.actualizar(id, datos, usuario, contextoDe(peticion));
  }

  @Post(':id/restablecer-contrasena')
  @RequierePermiso('usuario:administrar')
  @HttpCode(200)
  restablecer(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UsuarioActual() usuario: UsuarioSesion,
    @Req() peticion: Request,
  ): Promise<ContrasenaTemporalVista> {
    return this.usuarios.restablecerContrasena(id, usuario, contextoDe(peticion));
  }

  @Post(':id/cerrar-sesiones')
  @RequierePermiso('usuario:administrar')
  @HttpCode(204)
  cerrarSesiones(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UsuarioActual() usuario: UsuarioSesion,
    @Req() peticion: Request,
  ): Promise<void> {
    return this.usuarios.cerrarSesiones(id, usuario, contextoDe(peticion));
  }
}
