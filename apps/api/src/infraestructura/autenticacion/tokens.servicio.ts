import { createHmac, randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { type TokenAcceso, esquemaTokenAcceso } from '@colmenapp/shared';
import {
  CONFIGURACION,
  type Configuracion,
  duracionAMs,
} from '../../configuracion/configuracion';

/**
 * Emisión y verificación de tokens (RF-06, docs/04 sección 2).
 *
 * - **Acceso:** JWT firmado con HS256 y vida corta (15 minutos por defecto).
 *   Viaja en la cabecera `Authorization` y vive solo en la memoria de la PWA.
 * - **Refresco:** valor aleatorio opaco de 384 bits, no un JWT. El servidor
 *   guarda únicamente su HMAC con `JWT_REFRESH_SECRET`: una copia de la base
 *   de datos no basta para fabricar ni reconocer tokens válidos.
 */
@Injectable()
export class TokensServicio {
  constructor(
    private readonly jwt: JwtService,
    @Inject(CONFIGURACION) private readonly config: Configuracion,
  ) {}

  emitirAcceso(contenido: TokenAcceso): { token: string; expiraEn: number } {
    const vidaMs = duracionAMs(this.config.jwt.vidaAcceso);
    const token = this.jwt.sign(
      { sub: contenido.sub, rol: contenido.rol, sv: contenido.sv },
      {
        secret: this.config.jwt.secretoAcceso,
        algorithm: 'HS256',
        expiresIn: Math.floor(vidaMs / 1000),
      },
    );
    return { token, expiraEn: Date.now() + vidaMs };
  }

  /** Devuelve el contenido del token o `null` si es inválido o caducó. */
  verificarAcceso(token: string): TokenAcceso | null {
    try {
      const crudo = this.jwt.verify<Record<string, unknown>>(token, {
        secret: this.config.jwt.secretoAcceso,
        algorithms: ['HS256'],
      });
      const resultado = esquemaTokenAcceso.safeParse(crudo);
      return resultado.success ? resultado.data : null;
    } catch {
      return null;
    }
  }

  generarRefresco(): { token: string; hash: string; expiraEn: Date } {
    const token = randomBytes(48).toString('base64url');
    const vidaMs = duracionAMs(this.config.jwt.vidaRefresco);
    return { token, hash: this.hashRefresco(token), expiraEn: new Date(Date.now() + vidaMs) };
  }

  hashRefresco(token: string): string {
    return createHmac('sha256', this.config.jwt.secretoRefresco).update(token).digest('hex');
  }

  get vidaRefrescoMs(): number {
    return duracionAMs(this.config.jwt.vidaRefresco);
  }
}
