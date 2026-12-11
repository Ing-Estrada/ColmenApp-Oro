import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  type FiltroRegistros,
  type Pagina,
  type RegistroVista,
  type UsuarioSesion,
  type ValoresRegistro,
  aplicarCorrecciones,
  cumpleFiltroNumerico,
  tieneFiltroNumerico,
} from '@colmenapp/shared';
import { AuditoriaServicio } from '../../infraestructura/auditoria/auditoria.servicio';
import {
  type ContenidoExportacion,
  XlsxServicio,
} from '../../infraestructura/exportacion/xlsx.servicio';
import { PrismaServicio } from '../../infraestructura/prisma/prisma.servicio';
import type { ContextoPeticion } from '../../presentacion/peticion';
import { valoresDeFila } from './valores-registro';

export const INCLUIR_REGISTRO = {
  colmena: { select: { codigo: true, apiario: { select: { id: true, nombre: true } } } },
  registradoPor: { select: { nombreCompleto: true } },
  // Las enmiendas en el orden en que se hicieron: se aplican en secuencia.
  enmiendas: {
    orderBy: { creadoEn: 'asc' },
    select: {
      id: true,
      idCliente: true,
      motivo: true,
      correcciones: true,
      creadoEn: true,
      autor: { select: { nombreCompleto: true } },
    },
  },
} as const satisfies Prisma.RegistroCampoInclude;

export type RegistroConRelaciones = Prisma.RegistroCampoGetPayload<{
  include: typeof INCLUIR_REGISTRO;
}>;

/** Tope de filas de una exportación: un año completo a 200 colmenas son ~5 400. */
const MAXIMO_FILAS_EXPORTACION = 50_000;

/** Valores vigentes de una fila: el original con sus enmiendas aplicadas en orden. */
export function valoresVigentes(r: RegistroConRelaciones): ValoresRegistro {
  return aplicarCorrecciones(valoresDeFila(r), r.enmiendas).valores;
}

/**
 * Consulta y filtrado (RF-04, RF-09) y exportación a XLSX (RF-08).
 *
 * Todo lo que sale de aquí muestra el valor VIGENTE de cada registro —el
 * original con sus enmiendas aplicadas— y señala que hubo corrección, como
 * exige RF-07. El original sigue intacto en la base de datos.
 */
@Injectable()
export class RegistrosConsulta {
  constructor(
    private readonly prisma: PrismaServicio,
    private readonly xlsx: XlsxServicio,
    private readonly auditoria: AuditoriaServicio,
  ) {}

  async listar(filtro: FiltroRegistros): Promise<Pagina<RegistroVista>> {
    if (tieneFiltroNumerico(filtro)) return this.listarConFiltroNumerico(filtro);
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

  /**
   * Con filtros numéricos (RF-04) el límite se compara con el valor VIGENTE,
   * que puede venir de una corrección y no está en la columna original. Por
   * eso se filtra en memoria lo que cumple las demás condiciones; a la escala
   * del cliente (200 colmenas, un año de datos) son unos pocos miles de filas.
   */
  private async listarConFiltroNumerico(filtro: FiltroRegistros): Promise<Pagina<RegistroVista>> {
    const candidatos = await this.prisma.registroCampo.findMany({
      where: this.condiciones(filtro),
      include: INCLUIR_REGISTRO,
      orderBy: { [filtro.orden]: filtro.direccion },
      take: MAXIMO_FILAS_EXPORTACION,
    });
    const cumplen = candidatos.filter((r) => cumpleFiltroNumerico(valoresVigentes(r), filtro));
    const inicio = (filtro.pagina - 1) * filtro.porPagina;
    return {
      total: cumplen.length,
      pagina: filtro.pagina,
      porPagina: filtro.porPagina,
      elementos: cumplen.slice(inicio, inicio + filtro.porPagina).map((r) => this.aVista(r)),
    };
  }

  /**
   * Un registro por el identificador que le dio el dispositivo. Es el que
   * conoce la PWA, también para los registros que aún no ha visto el servidor.
   */
  async obtenerPorIdCliente(idCliente: string): Promise<RegistroVista> {
    const registro = await this.prisma.registroCampo.findUnique({
      where: { idCliente },
      include: INCLUIR_REGISTRO,
    });
    if (!registro) throw new NotFoundException('El registro no está en el servidor.');
    return this.aVista(registro);
  }

  async exportar(
    filtro: FiltroRegistros,
    autor: UsuarioSesion,
    contexto: ContextoPeticion,
  ): Promise<{ archivo: Buffer; nombre: string }> {
    const registros = (
      await this.prisma.registroCampo.findMany({
        where: this.condiciones(filtro),
        include: INCLUIR_REGISTRO,
        orderBy: { fechaEvento: 'asc' },
        take: MAXIMO_FILAS_EXPORTACION,
      })
    ).filter((r) => cumpleFiltroNumerico(valoresVigentes(r), filtro));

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
      const v = valoresVigentes(r);
      const comun = {
        fechaEvento: r.fechaEvento,
        apiario: r.colmena.apiario.nombre,
        colmena: r.colmena.codigo,
        notas: v.notas,
        registradoPor: r.registradoPor.nombreCompleto,
        acompanante: r.acompanante,
        enmendado: r.enmiendas.length > 0,
      };

      if (v.tipo === 'DIAGNOSTICO') {
        contenido.diagnosticos.push({
          ...comun,
          estadoCamaraCria: v.estadoCamaraCria,
          numeroCuadros: v.numeroCuadros,
          postura: v.postura,
          reservasMiel: v.reservasMiel,
          temperamento: v.temperamento,
          faltantes: [...v.faltantes],
          latitud: r.latitud?.toNumber() ?? null,
          longitud: r.longitud?.toNumber() ?? null,
        });
      } else if (v.tipo === 'COSECHA') {
        contenido.cosechas.push({
          ...comun,
          producto: v.producto,
          cantidadKg: v.cantidadKg,
          tipoMiel: v.tipoMiel,
        });
      } else {
        contenido.sanidad.push({
          ...comun,
          productoAplicado: v.productoAplicado,
          motivo: v.motivo,
          dosis: v.dosis,
          unidadDosis: v.unidadDosis,
          diasRetiro: v.diasRetiro,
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
          cuadrosMin: filtro.cuadrosMin,
          cuadrosMax: filtro.cuadrosMax,
          kgMin: filtro.kgMin,
          kgMax: filtro.kgMax,
          dosisMin: filtro.dosisMin,
          dosisMax: filtro.dosisMax,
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
    const { valores: v, cambios } = aplicarCorrecciones(valoresDeFila(r), r.enmiendas);
    const nulos = {
      estadoCamaraCria: null,
      numeroCuadros: null,
      postura: null,
      reservasMiel: null,
      temperamento: null,
      faltantes: [],
      producto: null,
      cantidadKg: null,
      tipoMiel: null,
      productoAplicado: null,
      motivo: null,
      dosis: null,
      unidadDosis: null,
      diasRetiro: null,
    };
    const { tipo: _tipo, ...propios } = v;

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
      registradoPorId: r.registradoPorId,
      acompanante: r.acompanante,
      enmiendas: r.enmiendas.length,
      correcciones: r.enmiendas.map((e, i) => ({
        id: e.id,
        idCliente: e.idCliente,
        motivo: e.motivo,
        autor: e.autor.nombreCompleto,
        creadoEn: e.creadoEn.toISOString(),
        cambios: cambios[i] ?? [],
      })),
      latitud: r.latitud?.toNumber() ?? null,
      longitud: r.longitud?.toNumber() ?? null,
      ubicacionVerosimil: r.ubicacionVerosimil,
      ...nulos,
      ...propios,
      faltantes: v.tipo === 'DIAGNOSTICO' ? [...v.faltantes] : [],
      notas: v.notas,
    };
  }
}
