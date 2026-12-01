import { createHash } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AccionAuditoria } from '@prisma/client';
import { PrismaServicio } from '../prisma/prisma.servicio';

export interface AsientoAuditoria {
  readonly actorId?: string | undefined;
  readonly accion: AccionAuditoria;
  readonly entidad: string;
  readonly entidadId?: string | undefined;
  readonly direccionIp?: string | undefined;
  readonly agenteUsuario?: string | undefined;
  readonly dispositivoId?: string | undefined;
  readonly detalle?: Record<string, unknown> | undefined;
  /** Contenido del cual se guarda la huella, no el contenido. */
  readonly payload?: unknown;
}

/**
 * Bitácora de auditoría (RNF-08).
 *
 * El cliente pidió explícitamente saber «quién hizo cada cambio y cuándo».
 *
 * Dos decisiones de diseño merecen explicación:
 *
 * 1. **Se almacena la huella SHA-256 del payload, no el payload.** Duplicar el
 *    contenido en un segundo lugar amplía la superficie de exposición sin
 *    aportar nada: el registro original es inmutable y sigue disponible. La
 *    huella permite demostrar que no fue alterado.
 *
 * 2. **Un fallo al asentar no interrumpe la operación del usuario.** Perder un
 *    asiento de auditoría es grave y se registra como error de severidad alta,
 *    pero impedir que un apicultor guarde su visita por un problema de la
 *    bitácora sería peor. El criterio es deliberado y se deja anotado: si la
 *    auditoría llegara a ser una obligación legal con requisito de
 *    completitud, esta decisión debe revertirse.
 */
@Injectable()
export class AuditoriaServicio {
  private readonly registro = new Logger(AuditoriaServicio.name);

  constructor(private readonly prisma: PrismaServicio) {}

  async asentar(asiento: AsientoAuditoria): Promise<void> {
    try {
      await this.prisma.bitacoraAuditoria.create({
        data: {
          actorId: asiento.actorId ?? null,
          accion: asiento.accion,
          entidad: asiento.entidad,
          entidadId: asiento.entidadId ?? null,
          huellaPayload: asiento.payload ? this.huella(asiento.payload) : null,
          direccionIp: asiento.direccionIp ?? null,
          agenteUsuario: asiento.agenteUsuario?.slice(0, 255) ?? null,
          dispositivoId: asiento.dispositivoId ?? null,
          // Prisma distingue el valor JSON nulo de la columna nula:
          // para dejar la columna vacía se usa Prisma.DbNull, no null.
          detalle: asiento.detalle
            ? (asiento.detalle as Prisma.InputJsonValue)
            : Prisma.DbNull,
        },
      });
    } catch (error) {
      this.registro.error(
        {
          accion: asiento.accion,
          entidad: asiento.entidad,
          entidadId: asiento.entidadId,
          error: error instanceof Error ? error.message : String(error),
        },
        'No se pudo asentar en la bitácora de auditoría',
      );
    }
  }

  private huella(payload: unknown): string {
    return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
  }
}
