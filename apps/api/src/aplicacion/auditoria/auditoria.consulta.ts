import { Injectable } from '@nestjs/common';
import type { AsientoAuditoriaVista, Pagina } from '@colmenapp/shared';
import { PrismaServicio } from '../../infraestructura/prisma/prisma.servicio';

/** Consulta de la bitácora (RF-16, CA-06): quién hizo qué y cuándo. */
@Injectable()
export class AuditoriaConsulta {
  constructor(private readonly prisma: PrismaServicio) {}

  async listar(pagina: number, porPagina: number): Promise<Pagina<AsientoAuditoriaVista>> {
    const [total, asientos] = await Promise.all([
      this.prisma.bitacoraAuditoria.count(),
      this.prisma.bitacoraAuditoria.findMany({
        include: { actor: { select: { nombreCompleto: true } } },
        orderBy: { creadoEn: 'desc' },
        skip: (pagina - 1) * porPagina,
        take: porPagina,
      }),
    ]);

    return {
      total,
      pagina,
      porPagina,
      elementos: asientos.map((a) => ({
        id: a.id,
        creadoEn: a.creadoEn.toISOString(),
        accion: a.accion,
        entidad: a.entidad,
        entidadId: a.entidadId,
        actor: a.actor?.nombreCompleto ?? null,
        direccionIp: a.direccionIp,
        detalle: a.detalle,
      })),
    };
  }
}
