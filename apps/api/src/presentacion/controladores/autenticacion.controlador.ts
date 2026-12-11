import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import {
  type AceptarAutorizacion,
  type CambiarContrasena,
  type Credenciales,
  type Sesion,
  type UsuarioSesion,
  esquemaAceptarAutorizacion,
  esquemaCambiarContrasena,
  esquemaCredenciales,
} from '@colmenapp/shared';
import {
  AutenticacionServicio,
  type ResultadoSesion,
} from '../../aplicacion/autenticacion/autenticacion.servicio';
import { ZodValidacionPipe } from '../../comun/zod-validacion.pipe';
import {
  CONFIGURACION,
  type Configuracion,
  cargarConfiguracion,
} from '../../configuracion/configuracion';
import { Publica, SinAutorizacionDatos } from '../decoradores/publica.decorador';
import { UsuarioActual } from '../decoradores/usuario-actual.decorador';
import { contextoDe, leerCookie } from '../peticion';

const COOKIE_REFRESCO = 'colmenapp_refresco';
const limiteAutenticacion = cargarConfiguracion().limite;

/**
 * Autenticación (RF-06).
 *
 * El token de refresco viaja en una cookie `HttpOnly` restringida a la ruta
 * de autenticación: el código de la página no puede leerla y el navegador no
 * la envía a ninguna otra ruta de la API.
 */
@ApiTags('Autenticación')
@Controller('auth')
export class AutenticacionControlador {
  constructor(
    private readonly autenticacion: AutenticacionServicio,
    @Inject(CONFIGURACION) private readonly config: Configuracion,
  ) {}

  @Post('login')
  @Publica()
  @HttpCode(200)
  @Throttle({
    default: {
      limit: limiteAutenticacion.autenticacion,
      ttl: limiteAutenticacion.ventanaSegundos * 1000,
    },
  })
  async iniciarSesion(
    @Body(new ZodValidacionPipe(esquemaCredenciales)) credenciales: Credenciales,
    @Req() peticion: Request,
    @Res({ passthrough: true }) respuesta: Response,
  ): Promise<Sesion> {
    const resultado = await this.autenticacion.iniciarSesion(credenciales, contextoDe(peticion));
    return this.entregar(resultado, respuesta);
  }

  @Post('refresco')
  @Publica()
  @HttpCode(200)
  async refrescar(
    @Req() peticion: Request,
    @Res({ passthrough: true }) respuesta: Response,
  ): Promise<Sesion> {
    const token = leerCookie(peticion, COOKIE_REFRESCO);
    if (!token) throw new UnauthorizedException('No hay una sesión abierta en este dispositivo.');

    try {
      const resultado = await this.autenticacion.refrescar(token, contextoDe(peticion));
      return this.entregar(resultado, respuesta);
    } catch (error) {
      respuesta.clearCookie(COOKIE_REFRESCO, this.opcionesCookie());
      throw error;
    }
  }

  @Post('cerrar-sesion')
  @Publica()
  @HttpCode(204)
  async cerrarSesion(
    @Req() peticion: Request,
    @Res({ passthrough: true }) respuesta: Response,
  ): Promise<void> {
    await this.autenticacion.cerrarSesion(
      leerCookie(peticion, COOKIE_REFRESCO),
      contextoDe(peticion),
    );
    respuesta.clearCookie(COOKIE_REFRESCO, this.opcionesCookie());
  }

  /** Cambio de la propia contraseña; devuelve una sesión nueva para este dispositivo. */
  @Post('cambiar-contrasena')
  @ApiBearerAuth()
  @SinAutorizacionDatos()
  @HttpCode(200)
  @Throttle({
    default: {
      limit: limiteAutenticacion.autenticacion,
      ttl: limiteAutenticacion.ventanaSegundos * 1000,
    },
  })
  async cambiarContrasena(
    @Body(new ZodValidacionPipe(esquemaCambiarContrasena)) datos: CambiarContrasena,
    @UsuarioActual() usuario: UsuarioSesion,
    @Req() peticion: Request,
    @Res({ passthrough: true }) respuesta: Response,
  ): Promise<Sesion> {
    const resultado = await this.autenticacion.cambiarContrasena(
      usuario.id,
      datos,
      contextoDe(peticion),
    );
    return this.entregar(resultado, respuesta);
  }

  @Get('yo')
  @ApiBearerAuth()
  @SinAutorizacionDatos()
  yo(@UsuarioActual() usuario: UsuarioSesion): UsuarioSesion {
    return usuario;
  }

  /** Aceptación de la autorización de datos personales (Ley 1581, art. 9). */
  @Post('autorizacion-datos')
  @ApiBearerAuth()
  @HttpCode(200)
  @SinAutorizacionDatos()
  aceptarAutorizacionDatos(
    @Body(new ZodValidacionPipe(esquemaAceptarAutorizacion)) _datos: AceptarAutorizacion,
    @UsuarioActual() usuario: UsuarioSesion,
    @Req() peticion: Request,
  ): Promise<UsuarioSesion> {
    return this.autenticacion.aceptarAutorizacionDatos(usuario, contextoDe(peticion));
  }

  private entregar(resultado: ResultadoSesion, respuesta: Response): Sesion {
    respuesta.cookie(COOKIE_REFRESCO, resultado.refresco.token, {
      ...this.opcionesCookie(),
      expires: resultado.refresco.expiraEn,
    });
    return resultado.sesion;
  }

  private opcionesCookie() {
    return {
      httpOnly: true,
      secure: this.config.esProduccion,
      sameSite: 'strict' as const,
      path: `/${this.config.prefijoGlobal}/auth`,
    };
  }
}
