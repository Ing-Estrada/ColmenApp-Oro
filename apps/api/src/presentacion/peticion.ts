import type { Request } from 'express';
import type { UsuarioSesion } from '@colmenapp/shared';

/** Petición HTTP tras pasar por la guarda de autenticación. */
export type PeticionAutenticada = Request & { usuario?: UsuarioSesion };

/** Datos de contexto que se asientan en la bitácora de auditoría. */
export interface ContextoPeticion {
  readonly direccionIp?: string | undefined;
  readonly agenteUsuario?: string | undefined;
}

export function contextoDe(peticion: Request): ContextoPeticion {
  return {
    direccionIp: peticion.ip,
    agenteUsuario: peticion.headers['user-agent'],
  };
}

export function extraerBearer(cabecera: string | undefined): string | null {
  if (!cabecera) return null;
  const [esquema, valor] = cabecera.split(' ');
  return esquema?.toLowerCase() === 'bearer' && valor ? valor : null;
}

/**
 * Lee una cookie sin depender de `cookie-parser`: la API solo necesita una
 * (el token de refresco), y una dependencia para eso no se justifica.
 */
export function leerCookie(peticion: Request, nombre: string): string | null {
  const cabecera = peticion.headers.cookie;
  if (!cabecera) return null;
  for (const parte of cabecera.split(';')) {
    const [clave, ...resto] = parte.trim().split('=');
    if (clave === nombre) return decodeURIComponent(resto.join('='));
  }
  return null;
}
