import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { FiltroRegistros, Pagina, RegistroVista, UsuarioSesion } from '@colmenapp/shared';
import { AuditoriaServicio } from '../../infraestructura/auditoria/auditoria.servicio';
import {
  type ContenidoExportacion,
  XlsxServicio,
} from '../../infraestructura/exportacion/xlsx.servicio';
import { PrismaServicio } from '../../infraestructura/prisma/prisma.servicio';
import type { ContextoPeticion } from '../../presentacion/peticion';

const INCLUIR_REGISTRO = {
  colmena: { select: { codigo: true, apiario: { select: { id: true, nombre: true } } } },
  registradoPor: { select: { nombreCompleto: true } },
  _count: { select: { enmiendas: true } },
} as const satisfies Prisma.RegistroCampoInclude;

type RegistroConRelaciones = Prisma.RegistroCampoGetPayload<{ include: typeof INCLUIR_REGISTRO }>;

/** Tope de filas de una exportación: un año completo a 200 colmenas son ~5 400. */
const MAXIMO_FILAS_EXPORTACION = 50_000;

/** Un CHECK de la base garantiza estos campos según el tipo; esto lo hace explícito al compilador. */
function requerido<T>(valor: T | null, campo: string): T {
  if (valor === null) {
    throw new Error(`Registro incoherente: falta «${campo}» pese a la restricción CHECK.`);
  }
  return valor;
}

/** Consulta y filtrado (RF-04, RF-09) y exportación a XLSX (RF-08). */
@Injectable()
export class RegistrosConsulta {
  constructor(
    private readonly prisma: PrismaServicio,
    private readonly xlsx: XlsxServicio,
    private readonly auditoria: AuditoriaServicio,
  ) {}

  async listar(filtro: FiltroRegistros): Promise<Pagina<RegistroVista>> {
    const where = this.condiciones(filtro);
    const [total, registros] = await Promise.all([
      this.prisma.registroCampo.count({ where }),
      this.prisma.registroCampo.findMany({
        where,
        include: INCLUIR_REGISTRO,
        orderBy: { [filtro.orden]: filtro.direccion },
        skip: (filtro.pagina - 1) * filtro.porPagina,
        take: filtro.porPagina,
      }),
    ]);

    return {
      total,
      pagina: filtro.pagina,
      porPagina: filtro.porPagina,
      elementos: registros.map((r) => this.aVista(r)),
    };
  }

  async exportar(
    filtro: FiltroRegistros,
    autor: UsuarioSesion,
    contexto: ContextoPeticion,
  ): Promise<{ archivo: Buffer; nombre: string }> {
    const registros = await this.prisma.registroCampo.findMany({
      where: this.condiciones(filtro),
      include: INCLUIR_REGISTRO,
      orderBy: { fechaEvento: 'asc' },
      take: MAXIMO_FILAS_EXPORTACION,
    });

    const fechas = registros.map((r) => r.fechaEvento.getTime());
    const desde = filtro.desde
      ? new Date(filtro.desde)
      : new Date(fechas.length ? Math.min(...fechas) : Date.now());
    const hasta = filtro.hasta
      ? new Date(filtro.hasta)
      : new Date(fechas.length ? Math.max(...fechas) : Date.now());

    const contenido: ContenidoExportacion = {
      periodo: { desde, hasta },
      generadoPor: autor.nombreCompleto,
      diagnosticos: [],
      cosechas: [],
      sanidad: [],
    };

    for (const r of registros) {
      const comun = {
        fechaEvento: r.fechaEvento,
        apiario: r.colmena.apiario.nombre,
        colmena: r.colmena.codigo,
        notas: r.notas,
        registradoPor: r.registradoPor.nombreCompleto,
        enmendado: r._count.enmiendas > 0,
      };

      if (r.tipo === 'DIAGNOSTICO') {
        contenido.diagnosticos.push({
          ...comun,
          estadoCamaraCria: requerido(r.estadoCamaraCria, 'estadoCamaraCria'),
          numeroCuadros: requerido(r.numeroCuadros, 'numeroCuadros'),
          postura: requerido(r.postura, 'postura'),
          reservasMiel: requerido(r.reservasMiel, 'reservasMiel'),
          temperamento: requerido(r.temperamento, 'temperamento'),
          faltantes: r.faltantes,
          latitud: r.latitud?.toNumber() ?? null,
          longitud: r.longitud?.toNumber() ?? null,
        });
      } else if (r.tipo === 'COSECHA') {
        contenido.cosechas.push({
          ...comun,
          producto: requerido(r.producto, 'producto'),
          cantidadKg: requerido(r.cantidadKg, 'cantidadKg').toNumber(),
          tipoMiel: r.tipoMiel,
        });
      } else {
        contenido.sanidad.push({
          ...comun,
          productoAplicado: requerido(r.productoAplicado, 'productoAplicado'),
          motivo: requerido(r.motivo, 'motivo'),
          dosis: requerido(r.dosis, 'dosis').toNumber(),
          unidadDosis: requerido(r.unidadDosis, 'unidadDosis'),
          diasRetiro: r.diasRetiro,
        });
      }
    }

    const archivo = await this.xlsx.generar(contenido);

    await this.auditoria.asentar({
      actorId: autor.id,
      accion: 'EXPORTACION',
      entidad: 'registro_campo',
      detalle: {
        filas: registros.length,
        filtro: {
          apiarioId: filtro.apiarioId,
          colmenaId: filtro.colmenaId,
          tipo: filtro.tipo,
          desde: filtro.desde,
          hasta: filtro.hasta,
        },
      },
      ...contexto,
    });

    // Día de calendario en Colombia: en UTC, el cierre del 31 de diciembre a
    // las 23:59 de Bogotá ya sería 1 de enero.
    const dia = (d: Date) =>
      new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(d);
    return { archivo, nombre: `colmenapp-registros_${dia(desde)}_${dia(hasta)}.xlsx` };
  }

  private condiciones(f: FiltroRegistros): Prisma.RegistroCampoWhereInput {
    return {
      ...(f.tipo ? { tipo: f.tipo } : {}),
      ...(f.colmenaId ? { colmenaId: f.colmenaId } : {}),
      ...(f.apiarioId ? { colmena: { apiarioId: f.apiarioId } } : {}),
      ...(f.registradoPorId ? { registradoPorId: f.registradoPorId } : {}),
      ...(f.desde || f.hasta
        ? {
            fechaEvento: {
              ...(f.desde ? { gte: new Date(f.desde) } : {}),
              ...(f.hasta ? { lte: new Date(f.hasta) } : {}),
            },
          }
        : {}),
    };
  }

  private aVista(r: RegistroConRelaciones): RegistroVista {
    return {
      id: r.id,
      idCliente: r.idCliente,
      tipo: r.tipo,
      fechaEvento: r.fechaEvento.toISOString(),
      creadoEn: r.creadoEn.toISOString(),
      colmenaId: r.colmenaId,
      colmenaCodigo: r.colmena.codigo,
      apiarioId: r.colmena.apiario.id,
      apiarioNombre: r.colmena.apiario.nombre,
      registradoPor: r.registradoPor.nombreCompleto,
      enmiendas: r._count.enmiendas,
      latitud: r.latitud?.toNumber() ?? null,
      longitud: r.longitud?.toNumber() ?? null,
      ubicacionVerosimil: r.ubicacionVerosimil,
      notas: r.notas,
      estadoCamaraCria: r.estadoCamaraCria,
      numeroCuadros: r.numeroCuadros,
      postura: r.postura,
      reservasMiel: r.reservasMiel,
      temperamento: r.temperamento,
      faltantes: r.faltantes,
      producto: r.producto,
      cantidadKg: r.cantidadKg?.toNumber() ?? null,
      tipoMiel: r.tipoMiel,
      productoAplicado: r.productoAplicado,
      motivo: r.motivo,
      dosis: r.dosis?.toNumber() ?? null,
      unidadDosis: r.unidadDosis,
      diasRetiro: r.diasRetiro,
    };
  }
}
