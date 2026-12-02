import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  type ActualizarApiario,
  type ActualizarColmena,
  type ApiarioAdminVista,
  type ColmenaAdminVista,
  type CrearApiario,
  type CrearColmena,
  ESTADOS_COLMENA_RETIRADA,
  type UsuarioSesion,
} from '@colmenapp/shared';
import { AuditoriaServicio } from '../../infraestructura/auditoria/auditoria.servicio';
import { PrismaServicio } from '../../infraestructura/prisma/prisma.servicio';
import type { ContextoPeticion } from '../../presentacion/peticion';

const VIOLACION_UNICIDAD = 'P2002';

/** Columna DATE de PostgreSQL ↔ día de calendario «AAAA-MM-DD», sin zona horaria. */
export const aFechaCalendario = (dia: string) => new Date(`${dia}T00:00:00.000Z`);
const deFechaCalendario = (fecha: Date | null) => fecha?.toISOString().slice(0, 10) ?? null;

const INCLUIR_APIARIO = {
  _count: {
    select: {
      colmenas: true,
    },
  },
} as const satisfies Prisma.ApiarioInclude;

type SinIndefinidos<T> = { [K in keyof T]?: Exclude<T[K], undefined> };

/** Quita las claves `undefined`: con `exactOptionalPropertyTypes`, Prisma no las acepta. */
function definidos<T extends object>(objeto: T): SinIndefinidos<T> {
  return Object.fromEntries(
    Object.entries(objeto).filter(([, valor]) => valor !== undefined),
  ) as SinIndefinidos<T>;
}

function esUnicidad(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === VIOLACION_UNICIDAD;
}

/**
 * Administración de apiarios y colmenas (RF-14).
 *
 * No hay borrado: una colmena con registros no puede desaparecer sin romper
 * su historial (`ON DELETE RESTRICT`). Un apiario se desactiva y una colmena
 * pasa a «Perdida» o «Trasladada»; ambos salen del catálogo de campo en la
 * siguiente descarga del dispositivo y su historial sigue consultable.
 */
@Injectable()
export class EstructuraServicio {
  constructor(
    private readonly prisma: PrismaServicio,
    private readonly auditoria: AuditoriaServicio,
  ) {}

  // ─── Apiarios ──────────────────────────────────────────────────────────────

  async listarApiarios(): Promise<ApiarioAdminVista[]> {
    const [apiarios, enUso] = await Promise.all([
      this.prisma.apiario.findMany({
        include: INCLUIR_APIARIO,
        // Solo por nombre: si los inactivos bajaran al final, la fila se
        // movería bajo el cursor justo después de desactivarla.
        orderBy: { nombre: 'asc' },
      }),
      this.prisma.colmena.groupBy({
        by: ['apiarioId'],
        where: { estado: { notIn: [...ESTADOS_COLMENA_RETIRADA] } },
        _count: { _all: true },
      }),
    ]);
    const enUsoPorApiario = new Map(enUso.map((g) => [g.apiarioId, g._count._all]));
    return apiarios.map((a) => this.aVistaApiario(a, enUsoPorApiario.get(a.id) ?? 0));
  }

  async crearApiario(
    datos: CrearApiario,
    autor: UsuarioSesion,
    contexto: ContextoPeticion,
  ): Promise<ApiarioAdminVista> {
    try {
      const apiario = await this.prisma.apiario.create({
        data: {
          nombre: datos.nombre,
          vereda: datos.vereda ?? null,
          municipio: datos.municipio,
          departamento: datos.departamento,
          latitud: datos.latitud ?? null,
          longitud: datos.longitud ?? null,
          altitudMetros: datos.altitudMetros ?? null,
          notas: datos.notas ?? null,
        },
        include: INCLUIR_APIARIO,
      });
      await this.auditoria.asentar({
        actorId: autor.id,
        accion: 'CREACION',
        entidad: 'apiario',
        entidadId: apiario.id,
        detalle: { nombre: apiario.nombre },
        payload: datos,
        ...contexto,
      });
      return this.aVistaApiario(apiario, 0);
    } catch (error) {
      if (esUnicidad(error)) {
        throw new ConflictException(`Ya existe un apiario llamado «${datos.nombre}».`);
      }
      throw error;
    }
  }

  async actualizarApiario(
    id: string,
    datos: ActualizarApiario,
    autor: UsuarioSesion,
    contexto: ContextoPeticion,
  ): Promise<ApiarioAdminVista> {
    const existente = await this.prisma.apiario.findUnique({ where: { id }, select: { id: true } });
    if (!existente) throw new NotFoundException('El apiario no existe.');

    try {
      const apiario = await this.prisma.apiario.update({
        where: { id },
        data: definidos(datos),
        include: INCLUIR_APIARIO,
      });
      const enUso = await this.prisma.colmena.count({
        where: { apiarioId: id, estado: { notIn: [...ESTADOS_COLMENA_RETIRADA] } },
      });
      await this.auditoria.asentar({
        actorId: autor.id,
        accion: 'ACTUALIZACION',
        entidad: 'apiario',
        entidadId: id,
        detalle: {
          campos: Object.keys(definidos(datos)),
          ...(datos.activo !== undefined ? { activo: datos.activo } : {}),
        },
        payload: datos,
        ...contexto,
      });
      return this.aVistaApiario(apiario, enUso);
    } catch (error) {
      if (esUnicidad(error)) {
        throw new ConflictException(`Ya existe un apiario llamado «${datos.nombre ?? ''}».`);
      }
      throw error;
    }
  }

  // ─── Colmenas ──────────────────────────────────────────────────────────────

  listarColmenas(apiarioId?: string): Promise<ColmenaAdminVista[]> {
    return this.consultarColmenas(apiarioId ? { apiarioId } : {});
  }

  private async consultarColmenas(where: Prisma.ColmenaWhereInput): Promise<ColmenaAdminVista[]> {
    const [colmenas, ultimos] = await Promise.all([
      this.prisma.colmena.findMany({
        where,
        include: {
          apiario: { select: { nombre: true } },
          _count: { select: { registros: true } },
        },
        orderBy: { codigo: 'asc' },
      }),
      this.prisma.registroCampo.groupBy({
        by: ['colmenaId'],
        where: { colmena: where },
        _max: { fechaEvento: true },
      }),
    ]);
    const ultimoPorColmena = new Map(
      ultimos.map((u) => [u.colmenaId, u._max.fechaEvento?.toISOString() ?? null]),
    );

    return colmenas.map((c) => ({
      id: c.id,
      codigo: c.codigo,
      apiarioId: c.apiarioId,
      apiarioNombre: c.apiario.nombre,
      estado: c.estado,
      instaladaEn: deFechaCalendario(c.instaladaEn),
      origen: c.origen,
      notas: c.notas,
      latitud: c.latitud?.toNumber() ?? null,
      longitud: c.longitud?.toNumber() ?? null,
      registros: c._count.registros,
      ultimoRegistro: ultimoPorColmena.get(c.id) ?? null,
    }));
  }

  async crearColmena(
    datos: CrearColmena,
    autor: UsuarioSesion,
    contexto: ContextoPeticion,
  ): Promise<ColmenaAdminVista> {
    await this.exigirApiario(datos.apiarioId);
    try {
      const colmena = await this.prisma.colmena.create({
        data: {
          codigo: datos.codigo,
          apiarioId: datos.apiarioId,
          estado: datos.estado,
          instaladaEn: datos.instaladaEn ? aFechaCalendario(datos.instaladaEn) : null,
          origen: datos.origen ?? null,
          notas: datos.notas ?? null,
          latitud: datos.latitud ?? null,
          longitud: datos.longitud ?? null,
        },
        select: { id: true, codigo: true },
      });
      await this.auditoria.asentar({
        actorId: autor.id,
        accion: 'CREACION',
        entidad: 'colmena',
        entidadId: colmena.id,
        detalle: { codigo: colmena.codigo, origen: 'formulario' },
        payload: datos,
        ...contexto,
      });
      return this.colmena(colmena.id);
    } catch (error) {
      if (esUnicidad(error)) {
        throw new ConflictException(`Ya existe una colmena con el código ${datos.codigo}.`);
      }
      throw error;
    }
  }

  async actualizarColmena(
    id: string,
    datos: ActualizarColmena,
    autor: UsuarioSesion,
    contexto: ContextoPeticion,
  ): Promise<ColmenaAdminVista> {
    const existente = await this.prisma.colmena.findUnique({
      where: { id },
      select: { estado: true, apiarioId: true },
    });
    if (!existente) throw new NotFoundException('La colmena no existe.');
    if (datos.apiarioId && datos.apiarioId !== existente.apiarioId) {
      await this.exigirApiario(datos.apiarioId);
    }

    const { instaladaEn, ...resto } = datos;
    try {
      await this.prisma.colmena.update({
        where: { id },
        data: {
          ...definidos(resto),
          ...(instaladaEn !== undefined
            ? { instaladaEn: instaladaEn ? aFechaCalendario(instaladaEn) : null }
            : {}),
        },
      });
    } catch (error) {
      if (esUnicidad(error)) {
        throw new ConflictException(`Ya existe una colmena con el código ${datos.codigo ?? ''}.`);
      }
      throw error;
    }

    await this.auditoria.asentar({
      actorId: autor.id,
      accion: 'ACTUALIZACION',
      entidad: 'colmena',
      entidadId: id,
      detalle: {
        campos: Object.keys(definidos(datos)),
        ...(datos.estado && datos.estado !== existente.estado
          ? { estadoAnterior: existente.estado, estadoNuevo: datos.estado }
          : {}),
        ...(datos.apiarioId && datos.apiarioId !== existente.apiarioId ? { traslado: true } : {}),
      },
      payload: datos,
      ...contexto,
    });
    return this.colmena(id);
  }

  private async colmena(id: string): Promise<ColmenaAdminVista> {
    const [vista] = await this.consultarColmenas({ id });
    if (!vista) throw new NotFoundException('La colmena no existe.');
    return vista;
  }

  private async exigirApiario(id: string): Promise<void> {
    const apiario = await this.prisma.apiario.findUnique({
      where: { id },
      select: { activo: true },
    });
    if (!apiario) throw new BadRequestException('El apiario elegido no existe.');
    if (!apiario.activo) {
      throw new BadRequestException('El apiario elegido está desactivado. Actívelo primero.');
    }
  }

  private aVistaApiario(
    a: Prisma.ApiarioGetPayload<{ include: typeof INCLUIR_APIARIO }>,
    enUso: number,
  ): ApiarioAdminVista {
    return {
      id: a.id,
      nombre: a.nombre,
      vereda: a.vereda,
      municipio: a.municipio,
      departamento: a.departamento,
      latitud: a.latitud?.toNumber() ?? null,
      longitud: a.longitud?.toNumber() ?? null,
      altitudMetros: a.altitudMetros,
      notas: a.notas,
      activo: a.activo,
      colmenasEnUso: enUso,
      colmenasTotal: a._count.colmenas,
    };
  }
}
