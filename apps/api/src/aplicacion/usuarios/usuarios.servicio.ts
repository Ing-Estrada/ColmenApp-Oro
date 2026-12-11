import { randomInt } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type Usuario } from '@prisma/client';
import { hash } from 'argon2';
import type {
  ActualizarUsuario,
  ContrasenaTemporalVista,
  CrearUsuario,
  UsuarioAdminVista,
  UsuarioSesion,
} from '@colmenapp/shared';
import { AuditoriaServicio } from '../../infraestructura/auditoria/auditoria.servicio';
import { PrismaServicio } from '../../infraestructura/prisma/prisma.servicio';
import type { ContextoPeticion } from '../../presentacion/peticion';
import { ARGON2 } from '../autenticacion/autenticacion.servicio';

/**
 * Alfabeto de la contraseña temporal: sin 0/O, 1/l/I ni símbolos, porque el
 * administrador suele dictarla por teléfono a un apicultor en campo.
 */
const ALFABETO = 'abcdefghijkmnpqrstuvwxyz23456789';

/** Cuatro grupos de cuatro: 16 caracteres aleatorios (80 bits), más fácil de dictar. */
export function contrasenaTemporal(): string {
  const grupos: string[] = [];
  for (let g = 0; g < 4; g += 1) {
    let grupo = '';
    for (let i = 0; i < 4; i += 1) grupo += ALFABETO[randomInt(ALFABETO.length)];
    grupos.push(grupo);
  }
  return grupos.join('-');
}

function aVista(u: Usuario): UsuarioAdminVista {
  return {
    id: u.id,
    usuario: u.usuario,
    nombreCompleto: u.nombreCompleto,
    rol: u.rol,
    telefono: u.telefono,
    activo: u.activo,
    ultimoAccesoEn: u.ultimoAccesoEn?.toISOString() ?? null,
    creadoEn: u.creadoEn.toISOString(),
  };
}

/**
 * Administración de usuarios (RF-15).
 *
 * Reglas que protegen de quedarse sin acceso:
 *  - Nadie se desactiva ni se quita el rol de administrador a sí mismo.
 *  - Siempre queda al menos un administrador activo.
 *
 * Desactivar, cambiar el rol o restablecer la contraseña cierra todas las
 * sesiones del usuario en el acto (incrementa `versionSesion`): la guarda de
 * autenticación lo verifica en cada petición, de modo que un teléfono perdido
 * deja de funcionar en cuanto el administrador actúa (docs/04, sección 7).
 */
@Injectable()
export class UsuariosServicio {
  constructor(
    private readonly prisma: PrismaServicio,
    private readonly auditoria: AuditoriaServicio,
  ) {}

  async listar(): Promise<UsuarioAdminVista[]> {
    const usuarios = await this.prisma.usuario.findMany({
      // Orden estable: desactivar a alguien no mueve su fila en la tabla.
      orderBy: { nombreCompleto: 'asc' },
    });
    return usuarios.map(aVista);
  }

  async crear(
    datos: CrearUsuario,
    autor: UsuarioSesion,
    contexto: ContextoPeticion,
  ): Promise<UsuarioAdminVista> {
    try {
      const usuario = await this.prisma.usuario.create({
        data: {
          usuario: datos.usuario,
          nombreCompleto: datos.nombreCompleto,
          rol: datos.rol,
          telefono: datos.telefono ?? null,
          contrasenaHash: await hash(datos.contrasena, ARGON2),
        },
      });
      await this.auditoria.asentar({
        actorId: autor.id,
        accion: 'CREACION',
        entidad: 'usuario',
        entidadId: usuario.id,
        detalle: { usuario: usuario.usuario, rol: usuario.rol },
        ...contexto,
      });
      return aVista(usuario);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException(`Ya existe el usuario «${datos.usuario}». Elija otro nombre.`);
      }
      throw error;
    }
  }

  async actualizar(
    id: string,
    datos: ActualizarUsuario,
    autor: UsuarioSesion,
    contexto: ContextoPeticion,
  ): Promise<UsuarioAdminVista> {
    const existente = await this.exigir(id);

    const pierdeAdministracion =
      existente.rol === 'ADMINISTRADOR' &&
      existente.activo &&
      (datos.activo === false || (datos.rol !== undefined && datos.rol !== 'ADMINISTRADOR'));

    if (pierdeAdministracion && id === autor.id) {
      throw new BadRequestException(
        'No puede desactivarse ni quitarse el rol de administrador a sí mismo. ' +
          'Pídaselo a otro administrador.',
      );
    }
    if (pierdeAdministracion) {
      const otros = await this.prisma.usuario.count({
        where: { rol: 'ADMINISTRADOR', activo: true, id: { not: id } },
      });
      if (otros === 0) {
        throw new BadRequestException('Debe quedar al menos un administrador activo.');
      }
    }

    // Un cambio de rol o una desactivación surten efecto en la siguiente
    // petición, no cuando caduque el token: se cierran sus sesiones.
    const cierraSesiones =
      (datos.activo === false && existente.activo) ||
      (datos.rol !== undefined && datos.rol !== existente.rol);

    const usuario = await this.prisma.$transaction(async (tx) => {
      const actualizado = await tx.usuario.update({
        where: { id },
        data: {
          ...(datos.nombreCompleto !== undefined ? { nombreCompleto: datos.nombreCompleto } : {}),
          ...(datos.telefono !== undefined ? { telefono: datos.telefono } : {}),
          ...(datos.rol !== undefined ? { rol: datos.rol } : {}),
          ...(datos.activo !== undefined ? { activo: datos.activo } : {}),
          ...(cierraSesiones ? { versionSesion: { increment: 1 } } : {}),
        },
      });
      if (cierraSesiones) {
        await tx.sesionRefresco.updateMany({
          where: { usuarioId: id, revocadaEn: null },
          data: { revocadaEn: new Date() },
        });
      }
      return actualizado;
    });

    await this.auditoria.asentar({
      actorId: autor.id,
      accion: 'ACTUALIZACION',
      entidad: 'usuario',
      entidadId: id,
      detalle: {
        campos: Object.keys(datos),
        ...(datos.activo !== undefined && datos.activo !== existente.activo
          ? { activo: datos.activo }
          : {}),
        ...(datos.rol !== undefined && datos.rol !== existente.rol
          ? { rolAnterior: existente.rol, rolNuevo: datos.rol }
          : {}),
      },
      ...contexto,
    });

    return aVista(usuario);
  }

  /**
   * Restablece la contraseña de otro usuario con una temporal que se muestra
   * una sola vez. El servidor solo guarda su hash.
   */
  async restablecerContrasena(
    id: string,
    autor: UsuarioSesion,
    contexto: ContextoPeticion,
  ): Promise<ContrasenaTemporalVista> {
    if (id === autor.id) {
      throw new BadRequestException('Para cambiar su propia contraseña use «Mi cuenta».');
    }
    const existente = await this.exigir(id);
    const temporal = contrasenaTemporal();

    await this.prisma.$transaction([
      this.prisma.usuario.update({
        where: { id },
        data: { contrasenaHash: await hash(temporal, ARGON2), versionSesion: { increment: 1 } },
      }),
      this.prisma.sesionRefresco.updateMany({
        where: { usuarioId: id, revocadaEn: null },
        data: { revocadaEn: new Date() },
      }),
    ]);

    await this.auditoria.asentar({
      actorId: autor.id,
      accion: 'CAMBIO_CONTRASENA',
      entidad: 'usuario',
      entidadId: id,
      detalle: { motivo: 'restablecimiento_por_administrador', usuario: existente.usuario },
      ...contexto,
    });

    return { usuario: existente.usuario, contrasenaTemporal: temporal };
  }

  /** Cierre remoto: para un teléfono perdido o una sesión olvidada en otro equipo. */
  async cerrarSesiones(
    id: string,
    autor: UsuarioSesion,
    contexto: ContextoPeticion,
  ): Promise<void> {
    const existente = await this.exigir(id);
    await this.prisma.$transaction([
      this.prisma.usuario.update({ where: { id }, data: { versionSesion: { increment: 1 } } }),
      this.prisma.sesionRefresco.updateMany({
        where: { usuarioId: id, revocadaEn: null },
        data: { revocadaEn: new Date() },
      }),
    ]);
    await this.auditoria.asentar({
      actorId: autor.id,
      accion: 'CIERRE_SESION',
      entidad: 'usuario',
      entidadId: id,
      detalle: { motivo: 'cierre_remoto_por_administrador', usuario: existente.usuario },
      ...contexto,
    });
  }

  private async exigir(id: string): Promise<Usuario> {
    const usuario = await this.prisma.usuario.findUnique({ where: { id } });
    if (!usuario) throw new NotFoundException('El usuario no existe.');
    return usuario;
  }
}
