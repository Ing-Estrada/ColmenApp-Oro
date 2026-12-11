import { randomBytes } from 'node:crypto';
import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { hash, verify } from 'argon2';
import {
  AUTORIZACION_DATOS,
  type CambiarContrasena,
  type Credenciales,
  type Sesion,
  type UsuarioSesion,
  autorizacionVigente,
} from '@colmenapp/shared';
import { AuditoriaServicio } from '../../infraestructura/auditoria/auditoria.servicio';
import { TokensServicio } from '../../infraestructura/autenticacion/tokens.servicio';
import { PrismaServicio } from '../../infraestructura/prisma/prisma.servicio';
import type { ContextoPeticion } from '../../presentacion/peticion';

/** Parámetros de Argon2id según OWASP; los mismos del seed. */
export const ARGON2 = { type: 2, memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;

/** Ventana en que un token recién rotado se considera carrera y no reutilización. */
const MARGEN_CARRERA_MS = 10_000;

const CREDENCIALES_INVALIDAS = 'Usuario o contraseña incorrectos.';
const SESION_INVALIDA = 'Su sesión terminó. Ingrese de nuevo con su usuario y contraseña.';

export interface ResultadoSesion {
  readonly sesion: Sesion;
  readonly refresco: { readonly token: string; readonly expiraEn: Date };
}

/**
 * Inicio de sesión, refresco rotatorio y cierre (RF-06).
 *
 * El refresco rota en cada uso: el token presentado se revoca y se entrega uno
 * nuevo. Si alguien presenta un token ya revocado, significa que dos partes
 * tienen copia del mismo —el usuario legítimo y un tercero—, así que se
 * revocan todas las sesiones del usuario y se incrementa `versionSesion`, lo
 * que invalida además los tokens de acceso en circulación.
 */
@Injectable()
export class AutenticacionServicio {
  /**
   * Hash de una contraseña aleatoria contra el que se verifica cuando el
   * usuario no existe. Así el tiempo de respuesta es el mismo exista o no, y
   * no se puede averiguar qué usuarios hay midiendo la demora.
   */
  private hashSenuelo: Promise<string> | null = null;

  constructor(
    private readonly prisma: PrismaServicio,
    private readonly tokens: TokensServicio,
    private readonly auditoria: AuditoriaServicio,
  ) {}

  async iniciarSesion(
    credenciales: Credenciales,
    contexto: ContextoPeticion,
  ): Promise<ResultadoSesion> {
    const usuario = await this.prisma.usuario.findUnique({
      where: { usuario: credenciales.usuario },
    });

    const hashAComparar = usuario?.contrasenaHash ?? (await this.obtenerHashSenuelo());
    const contrasenaValida = await verify(hashAComparar, credenciales.contrasena).catch(
      () => false,
    );

    if (!usuario || !usuario.activo || !contrasenaValida) {
      await this.auditoria.asentar({
        actorId: usuario?.id,
        accion: 'INICIO_SESION_FALLIDO',
        entidad: 'usuario',
        entidadId: credenciales.usuario,
        ...contexto,
      });
      throw new UnauthorizedException(CREDENCIALES_INVALIDAS);
    }

    await this.prisma.usuario.update({
      where: { id: usuario.id },
      data: { ultimoAccesoEn: new Date() },
    });

    const resultado = await this.abrirSesion(usuario);

    await this.auditoria.asentar({
      actorId: usuario.id,
      accion: 'INICIO_SESION',
      entidad: 'usuario',
      entidadId: usuario.id,
      ...contexto,
    });

    return resultado;
  }

  async refrescar(tokenRefresco: string, contexto: ContextoPeticion): Promise<ResultadoSesion> {
    const sesion = await this.prisma.sesionRefresco.findUnique({
      where: { tokenHash: this.tokens.hashRefresco(tokenRefresco) },
      include: { usuario: true },
    });

    if (!sesion) throw new UnauthorizedException(SESION_INVALIDA);

    if (sesion.revocadaEn !== null) {
      // Un token revocado hace instantes suele ser una carrera legítima (dos
      // pestañas refrescando a la vez), no un robo: se rechaza sin castigar.
      const revocadaHaceMs = Date.now() - sesion.revocadaEn.getTime();
      if (revocadaHaceMs > MARGEN_CARRERA_MS) {
        await this.revocarTodo(sesion.usuarioId, 'reutilizacion_token_refresco', contexto);
      }
      throw new UnauthorizedException(SESION_INVALIDA);
    }

    if (sesion.expiraEn.getTime() <= Date.now() || !sesion.usuario.activo) {
      throw new UnauthorizedException(SESION_INVALIDA);
    }

    // La revocación es condicional: si dos peticiones de refresco con el mismo
    // token llegan a la vez, solo una gana y la otra recibe 401.
    const revocadas = await this.prisma.sesionRefresco.updateMany({
      where: { id: sesion.id, revocadaEn: null },
      data: { revocadaEn: new Date() },
    });
    if (revocadas.count === 0) throw new UnauthorizedException(SESION_INVALIDA);

    return this.abrirSesion(sesion.usuario, sesion.dispositivoId);
  }

  async cerrarSesion(tokenRefresco: string | null, contexto: ContextoPeticion): Promise<void> {
    if (!tokenRefresco) return;

    const sesion = await this.prisma.sesionRefresco.findUnique({
      where: { tokenHash: this.tokens.hashRefresco(tokenRefresco) },
      select: { id: true, usuarioId: true, revocadaEn: true },
    });
    if (!sesion || sesion.revocadaEn !== null) return;

    await this.prisma.sesionRefresco.update({
      where: { id: sesion.id },
      data: { revocadaEn: new Date() },
    });
    await this.auditoria.asentar({
      actorId: sesion.usuarioId,
      accion: 'CIERRE_SESION',
      entidad: 'usuario',
      entidadId: sesion.usuarioId,
      ...contexto,
    });
  }

  /**
   * Cambio de la propia contraseña (RF-15). Exige la actual, cierra todas las
   * demás sesiones del usuario —un tercero que la conociera queda fuera— y
   * abre una nueva para el dispositivo desde el que se hizo el cambio.
   *
   * Una contraseña actual incorrecta responde 400 y no 401: el cliente
   * interpreta 401 como «sesión terminada» y llevaría al usuario al ingreso.
   */
  async cambiarContrasena(
    usuarioId: string,
    datos: CambiarContrasena,
    contexto: ContextoPeticion,
  ): Promise<ResultadoSesion> {
    const usuario = await this.prisma.usuario.findUnique({ where: { id: usuarioId } });
    if (!usuario || !usuario.activo) throw new UnauthorizedException(SESION_INVALIDA);

    const valida = await verify(usuario.contrasenaHash, datos.contrasenaActual).catch(() => false);
    if (!valida) {
      await this.auditoria.asentar({
        actorId: usuario.id,
        accion: 'INTENTO_MODIFICACION_BLOQUEADO',
        entidad: 'usuario',
        entidadId: usuario.id,
        detalle: { motivo: 'cambio_contrasena_con_actual_incorrecta' },
        ...contexto,
      });
      throw new BadRequestException({
        mensaje: 'La contraseña actual no es correcta.',
        errores: { contrasenaActual: ['La contraseña actual no es correcta.'] },
      });
    }

    const [actualizado] = await this.prisma.$transaction([
      this.prisma.usuario.update({
        where: { id: usuario.id },
        data: {
          contrasenaHash: await hash(datos.contrasenaNueva, ARGON2),
          versionSesion: { increment: 1 },
        },
      }),
      this.prisma.sesionRefresco.updateMany({
        where: { usuarioId: usuario.id, revocadaEn: null },
        data: { revocadaEn: new Date() },
      }),
    ]);

    await this.auditoria.asentar({
      actorId: usuario.id,
      accion: 'CAMBIO_CONTRASENA',
      entidad: 'usuario',
      entidadId: usuario.id,
      detalle: { motivo: 'cambio_por_el_propio_usuario' },
      ...contexto,
    });

    return this.abrirSesion(actualizado);
  }

  /**
   * Autorización para el tratamiento de datos personales (Ley 1581, art. 9).
   * Queda la versión aceptada y el momento en el usuario, y el hecho en la
   * bitácora, para poder probarla después.
   */
  async aceptarAutorizacionDatos(
    usuario: UsuarioSesion,
    contexto: ContextoPeticion,
  ): Promise<UsuarioSesion> {
    const aceptadaEn = new Date();
    await this.prisma.usuario.update({
      where: { id: usuario.id },
      data: {
        autorizacionDatosEn: aceptadaEn,
        autorizacionDatosVersion: AUTORIZACION_DATOS.version,
      },
    });
    await this.auditoria.asentar({
      actorId: usuario.id,
      accion: 'ACTUALIZACION',
      entidad: 'usuario',
      entidadId: usuario.id,
      detalle: {
        motivo: 'autorizacion_datos_personales',
        version: AUTORIZACION_DATOS.version,
        aceptadaEn: aceptadaEn.toISOString(),
      },
      ...contexto,
    });
    return { ...usuario, autorizacionDatosVigente: true };
  }

  private async abrirSesion(
    usuario: {
      id: string;
      usuario: string;
      nombreCompleto: string;
      rol: UsuarioSesion['rol'];
      versionSesion: number;
      autorizacionDatosVersion: string | null;
    },
    dispositivoId: string | null = null,
  ): Promise<ResultadoSesion> {
    const refresco = this.tokens.generarRefresco();

    await this.prisma.sesionRefresco.create({
      data: {
        usuarioId: usuario.id,
        tokenHash: refresco.hash,
        expiraEn: refresco.expiraEn,
        dispositivoId,
      },
    });

    // Purga oportunista de sesiones caducadas: con 7 usuarios no amerita una
    // tarea programada aparte.
    await this.prisma.sesionRefresco.deleteMany({
      where: { usuarioId: usuario.id, expiraEn: { lt: new Date() } },
    });

    const acceso = this.tokens.emitirAcceso({
      sub: usuario.id,
      rol: usuario.rol,
      sv: usuario.versionSesion,
    });

    return {
      sesion: {
        tokenAcceso: acceso.token,
        expiraEn: acceso.expiraEn,
        usuario: {
          id: usuario.id,
          usuario: usuario.usuario,
          nombreCompleto: usuario.nombreCompleto,
          rol: usuario.rol,
          autorizacionDatosVigente: autorizacionVigente(usuario.autorizacionDatosVersion),
        },
      },
      refresco: { token: refresco.token, expiraEn: refresco.expiraEn },
    };
  }

  private async revocarTodo(
    usuarioId: string,
    motivo: string,
    contexto: ContextoPeticion,
  ): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.sesionRefresco.updateMany({
        where: { usuarioId, revocadaEn: null },
        data: { revocadaEn: new Date() },
      }),
      this.prisma.usuario.update({
        where: { id: usuarioId },
        data: { versionSesion: { increment: 1 } },
      }),
    ]);
    await this.auditoria.asentar({
      actorId: usuarioId,
      accion: 'CIERRE_SESION',
      entidad: 'usuario',
      entidadId: usuarioId,
      detalle: { motivo },
      ...contexto,
    });
  }

  private obtenerHashSenuelo(): Promise<string> {
    this.hashSenuelo ??= hash(randomBytes(32).toString('base64url'), ARGON2);
    return this.hashSenuelo;
  }
}
