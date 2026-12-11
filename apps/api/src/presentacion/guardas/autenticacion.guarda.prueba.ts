import { ForbiddenException, UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AUTORIZACION_DATOS } from '@colmenapp/shared';
import { describe, expect, it } from 'vitest';
import type { TokensServicio } from '../../infraestructura/autenticacion/tokens.servicio';
import type { PrismaServicio } from '../../infraestructura/prisma/prisma.servicio';
import { CLAVE_SIN_AUTORIZACION_DATOS } from '../decoradores/publica.decorador';
import type { PeticionAutenticada } from '../peticion';
import { AutenticacionGuarda } from './autenticacion.guarda';

/** Ruta de prueba; los metadatos se ponen a mano como lo haría el decorador. */
function manejador(sinAutorizacion: boolean): () => void {
  const fn = () => undefined;
  if (sinAutorizacion) Reflect.defineMetadata(CLAVE_SIN_AUTORIZACION_DATOS, true, fn);
  return fn;
}

function armar(versionAceptada: string | null, opciones: { activo?: boolean } = {}) {
  const usuario = {
    id: 'u-1',
    usuario: 'maria',
    nombreCompleto: 'María Gómez',
    rol: 'REGISTRADOR',
    activo: opciones.activo ?? true,
    versionSesion: 3,
    autorizacionDatosVersion: versionAceptada,
  };
  const tokens = {
    verificarAcceso: (t: string) => (t === 'valido' ? { sub: 'u-1', sv: 3 } : null),
  } as unknown as TokensServicio;
  const prisma = {
    usuario: { findUnique: async () => usuario },
  } as unknown as PrismaServicio;
  return new AutenticacionGuarda(new Reflector(), tokens, prisma);
}

function contexto(token: string | null, sinAutorizacion = false) {
  const peticion = {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  } as unknown as PeticionAutenticada;
  const ctx = {
    getHandler: () => manejador(sinAutorizacion),
    getClass: () => class Controlador {},
    switchToHttp: () => ({ getRequest: () => peticion }),
  } as unknown as ExecutionContext;
  return { ctx, peticion };
}

describe('Guarda de autenticación · autorización de datos (SRS §7, Ley 1581)', () => {
  it('deja pasar a quien ya aceptó la versión vigente', async () => {
    const { ctx, peticion } = contexto('valido');
    await expect(armar(AUTORIZACION_DATOS.version).canActivate(ctx)).resolves.toBe(true);
    expect(peticion.usuario?.autorizacionDatosVigente).toBe(true);
  });

  it('bloquea las rutas de datos hasta que acepte', async () => {
    const { ctx } = contexto('valido');
    await expect(armar(null).canActivate(ctx)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('pide aceptar de nuevo si la autorización cambió de versión', async () => {
    const { ctx } = contexto('valido');
    await expect(armar('2025-01-01').canActivate(ctx)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('permite las rutas marcadas para leer el perfil y aceptar', async () => {
    const { ctx, peticion } = contexto('valido', true);
    await expect(armar(null).canActivate(ctx)).resolves.toBe(true);
    expect(peticion.usuario?.autorizacionDatosVigente).toBe(false);
  });

  it('sigue exigiendo sesión válida antes que la autorización', async () => {
    await expect(armar(null).canActivate(contexto(null, true).ctx)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(
      armar(AUTORIZACION_DATOS.version, { activo: false }).canActivate(contexto('valido').ctx),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
