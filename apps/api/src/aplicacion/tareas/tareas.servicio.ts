import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type {
  CambiarEstadoTarea,
  CrearTarea,
  FiltroTareas,
  TareaVista,
  UsuarioSesion,
} from '@colmenapp/shared';
import { AuditoriaServicio } from '../../infraestructura/auditoria/auditoria.servicio';
import { PrismaServicio } from '../../infraestructura/prisma/prisma.servicio';
import type { ContextoPeticion } from '../../presentacion/peticion';

export const INCLUIR_TAREA = {
  apiario: { select: { nombre: true } },
  colmena: { select: { codigo: true, apiarioId: true, apiario: { select: { nombre: true } } } },
  creadaPor: { select: { nombreCompleto: true } },
} as const satisfies Prisma.TareaProgramadaInclude;

type TareaConRelaciones = Prisma.TareaProgramadaGetPayload<{ include: typeof INCLUIR_TAREA }>;

/**
 * La restricción `chk_tarea_un_solo_ambito` guarda la tarea en la colmena o en
 * el apiario, nunca en ambos. Para mostrarla, el apiario de una tarea de
 * colmena se deduce de la colmena: así aparece también en la lista del apiario
 * que el registrador está visitando.
 */
export function aTareaVista(t: TareaConRelaciones): TareaVista {
  return {
    id: t.id,
    descripcion: t.descripcion,
    // Columna DATE: se entrega como día de calendario, sin hora ni zona.
    fechaObjetivo: t.fechaObjetivo.toISOString().slice(0, 10),
    estado: t.estado,
    apiarioId: t.apiarioId ?? t.colmena?.apiarioId ?? null,
    apiarioNombre: t.apiario?.nombre ?? t.colmena?.apiario.nombre ?? null,
    colmenaId: t.colmenaId,
    colmenaCodigo: t.colmena?.codigo ?? null,
    creadaPor: t.creadaPor.nombreCompleto,
    completadaEn: t.completadaEn?.toISOString() ?? null,
  };
}

/** Programación de actividades (RF-10) y su consulta en campo (RF-13). */
@Injectable()
export class TareasServicio {
  constructor(
    private readonly prisma: PrismaServicio,
    private readonly auditoria: AuditoriaServicio,
  ) {}

  async listar(filtro: FiltroTareas): Promise<TareaVista[]> {
    const tareas = await this.prisma.tareaProgramada.findMany({
      where: {
        ...(filtro.estado ? { estado: filtro.estado } : {}),
        ...(filtro.apiarioId
          ? { OR: [{ apiarioId: filtro.apiarioId }, { colmena: { apiarioId: filtro.apiarioId } }] }
          : {}),
        ...(filtro.colmenaId ? { colmenaId: filtro.colmenaId } : {}),
      },
      include: INCLUIR_TAREA,
      orderBy: [{ fechaObjetivo: 'asc' }, { creadoEn: 'asc' }],
      take: 500,
    });
    return tareas.map(aTareaVista);
  }

  async crear(
    datos: CrearTarea,
    autor: UsuarioSesion,
    contexto: ContextoPeticion,
  ): Promise<TareaVista> {
    // Ámbito único (chk_tarea_un_solo_ambito): si se eligió colmena, la tarea
    // es de la colmena; el apiario indicado solo sirve para verificarla.
    const apiarioId = datos.colmenaId ? null : (datos.apiarioId ?? null);

    if (datos.colmenaId) {
      const colmena = await this.prisma.colmena.findUnique({
        where: { id: datos.colmenaId },
        select: { apiarioId: true },
      });
      if (!colmena) throw new BadRequestException('La colmena elegida no existe.');
      if (datos.apiarioId && datos.apiarioId !== colmena.apiarioId) {
        throw new BadRequestException('La colmena elegida no pertenece a ese apiario.');
      }
    } else if (apiarioId) {
      const apiario = await this.prisma.apiario.findUnique({
        where: { id: apiarioId },
        select: { id: true },
      });
      if (!apiario) throw new BadRequestException('El apiario elegido no existe.');
    }

    const tarea = await this.prisma.tareaProgramada.create({
      data: {
        descripcion: datos.descripcion,
        fechaObjetivo: new Date(`${datos.fechaObjetivo}T00:00:00.000Z`),
        apiarioId,
        colmenaId: datos.colmenaId ?? null,
        creadaPorId: autor.id,
      },
      include: INCLUIR_TAREA,
    });

    await this.auditoria.asentar({
      actorId: autor.id,
      accion: 'CREACION',
      entidad: 'tarea_programada',
      entidadId: tarea.id,
      payload: datos,
      ...contexto,
    });

    return aTareaVista(tarea);
  }

  async cambiarEstado(
    id: string,
    datos: CambiarEstadoTarea,
    autor: UsuarioSesion,
    contexto: ContextoPeticion,
  ): Promise<TareaVista> {
    const existente = await this.prisma.tareaProgramada.findUnique({
      where: { id },
      select: { estado: true },
    });
    if (!existente) throw new NotFoundException('La actividad no existe.');

    const tarea = await this.prisma.tareaProgramada.update({
      where: { id },
      data: {
        estado: datos.estado,
        completadaEn: datos.estado === 'COMPLETADA' ? new Date() : null,
      },
      include: INCLUIR_TAREA,
    });

    await this.auditoria.asentar({
      actorId: autor.id,
      accion: 'ACTUALIZACION',
      entidad: 'tarea_programada',
      entidadId: id,
      detalle: { estadoAnterior: existente.estado, estadoNuevo: datos.estado },
      ...contexto,
    });

    return aTareaVista(tarea);
  }
}
