import { Injectable } from '@nestjs/common';
import type { CatalogoCampo } from '@colmenapp/shared';
import { PrismaServicio } from '../../infraestructura/prisma/prisma.servicio';
import { aTareaVista, INCLUIR_TAREA } from '../tareas/tareas.servicio';

/**
 * Catálogo que el dispositivo descarga para operar sin red (docs/05, sección 7).
 *
 * Se entrega completo en cada descarga y no de forma incremental: con 200
 * colmenas son unos pocos kilobytes, y la descarga completa refleja también
 * las bajas, que una descarga incremental por fecha de cambio no capta.
 */
@Injectable()
export class CatalogoConsulta {
  constructor(private readonly prisma: PrismaServicio) {}

  async obtener(): Promise<CatalogoCampo> {
    const [apiarios, colmenas, tareas, ultimos] = await Promise.all([
      this.prisma.apiario.findMany({ where: { activo: true }, orderBy: { nombre: 'asc' } }),
      this.prisma.colmena.findMany({
        where: { apiario: { activo: true }, estado: { notIn: ['PERDIDA', 'TRASLADADA'] } },
        include: { apiario: { select: { nombre: true } } },
        orderBy: { codigo: 'asc' },
      }),
      this.prisma.tareaProgramada.findMany({
        where: { estado: { in: ['PENDIENTE', 'EN_CURSO'] } },
        include: INCLUIR_TAREA,
        orderBy: { fechaObjetivo: 'asc' },
      }),
      // Última visita de cada colmena, para que un dispositivo nuevo sepa qué
      // colmenas ya se revisaron aunque no las haya registrado él.
      this.prisma.registroCampo.groupBy({ by: ['colmenaId'], _max: { fechaEvento: true } }),
    ]);

    const ultimoPorColmena = new Map(
      ultimos.map((u) => [u.colmenaId, u._max.fechaEvento?.toISOString() ?? null]),
    );

    return {
      generadoEn: new Date().toISOString(),
      apiarios: apiarios.map((a) => ({
        id: a.id,
        nombre: a.nombre,
        vereda: a.vereda,
        municipio: a.municipio,
        latitud: a.latitud?.toNumber() ?? null,
        longitud: a.longitud?.toNumber() ?? null,
      })),
      colmenas: colmenas.map((c) => ({
        id: c.id,
        codigo: c.codigo,
        apiarioId: c.apiarioId,
        apiarioNombre: c.apiario.nombre,
        estado: c.estado,
        ultimoRegistro: ultimoPorColmena.get(c.id) ?? null,
      })),
      tareas: tareas.map(aTareaVista),
    };
  }
}
