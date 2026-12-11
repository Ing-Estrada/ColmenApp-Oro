import { Injectable } from '@nestjs/common';
import {
  type EstadoColmena,
  type FiltroProductividad,
  type ProductividadColmenaVista,
  type ReporteProductividadVista,
  aplicarCorrecciones,
} from '@colmenapp/shared';
import { PrismaServicio } from '../../infraestructura/prisma/prisma.servicio';
import { valoresDeFila } from '../registros/valores-registro';

interface Acumulado {
  colmenaId: string;
  codigo: string;
  apiarioNombre: string;
  estado: EstadoColmena;
  totalKg: number;
  cosechas: number;
  ultimaCosecha: Date;
}

/** Suma decimal sin arrastrar el error binario de 0,1 + 0,2. */
function sumarKg(a: number, b: number): number {
  return Math.round((a + b) * 1_000) / 1_000;
}

/**
 * RF-12 · Colmenas más productoras por producto.
 *
 * Se calcula en la aplicación y no con un GROUP BY en SQL porque cada cosecha
 * debe contarse con su valor VIGENTE: una enmienda puede haber corregido la
 * cantidad o incluso el producto (RF-07). Con 200 colmenas y una cosecha por
 * colmena cada pocas semanas, un año son unos pocos miles de filas.
 *
 * Junto a la producción se entrega el último diagnóstico de cada colmena:
 * para elegir castas de cría de reinas el temperamento pesa tanto como los
 * kilos, y una colmena muy productiva pero altamente defensiva no es buena
 * candidata.
 */
@Injectable()
export class ProductividadConsulta {
  constructor(private readonly prisma: PrismaServicio) {}

  async calcular(filtro: FiltroProductividad): Promise<ReporteProductividadVista> {
    const cosechas = await this.prisma.registroCampo.findMany({
      where: {
        tipo: 'COSECHA',
        ...(filtro.apiarioId ? { colmena: { apiarioId: filtro.apiarioId } } : {}),
        ...(filtro.desde || filtro.hasta
          ? {
              fechaEvento: {
                ...(filtro.desde ? { gte: new Date(filtro.desde) } : {}),
                ...(filtro.hasta ? { lte: new Date(filtro.hasta) } : {}),
              },
            }
          : {}),
      },
      include: {
        colmena: { select: { codigo: true, estado: true, apiario: { select: { nombre: true } } } },
        enmiendas: { orderBy: { creadoEn: 'asc' }, select: { correcciones: true } },
      },
    });

    const porColmena = new Map<string, Acumulado>();
    for (const c of cosechas) {
      const vigente = aplicarCorrecciones(valoresDeFila(c), c.enmiendas).valores;
      if (vigente.tipo !== 'COSECHA' || vigente.producto !== filtro.producto) continue;

      const previo = porColmena.get(c.colmenaId);
      if (previo) {
        previo.totalKg = sumarKg(previo.totalKg, vigente.cantidadKg);
        previo.cosechas += 1;
        if (c.fechaEvento > previo.ultimaCosecha) previo.ultimaCosecha = c.fechaEvento;
      } else {
        porColmena.set(c.colmenaId, {
          colmenaId: c.colmenaId,
          codigo: c.colmena.codigo,
          apiarioNombre: c.colmena.apiario.nombre,
          estado: c.colmena.estado,
          totalKg: vigente.cantidadKg,
          cosechas: 1,
          ultimaCosecha: c.fechaEvento,
        });
      }
    }

    const ordenadas = [...porColmena.values()].sort(
      (a, b) =>
        b.totalKg - a.totalKg ||
        b.totalKg / b.cosechas - a.totalKg / a.cosechas ||
        a.codigo.localeCompare(b.codigo, 'es'),
    );
    const seleccion = ordenadas.slice(0, filtro.limite);
    const diagnosticos = await this.ultimosDiagnosticos(seleccion.map((c) => c.colmenaId));

    const colmenas: ProductividadColmenaVista[] = seleccion.map((c, i) => {
      const d = diagnosticos.get(c.colmenaId);
      return {
        posicion: i + 1,
        colmenaId: c.colmenaId,
        codigo: c.codigo,
        apiarioNombre: c.apiarioNombre,
        estado: c.estado,
        totalKg: c.totalKg,
        cosechas: c.cosechas,
        promedioKg: Math.round((c.totalKg / c.cosechas) * 1_000) / 1_000,
        ultimaCosecha: c.ultimaCosecha.toISOString(),
        temperamento: d?.temperamento ?? null,
        estadoCamaraCria: d?.estadoCamaraCria ?? null,
      };
    });

    return {
      producto: filtro.producto,
      desde: filtro.desde ?? null,
      hasta: filtro.hasta ?? null,
      totalKg: ordenadas.reduce((suma, c) => sumarKg(suma, c.totalKg), 0),
      colmenasConCosecha: ordenadas.length,
      colmenas,
    };
  }

  /** Último diagnóstico de cada colmena, con sus correcciones aplicadas. */
  private async ultimosDiagnosticos(colmenaIds: string[]) {
    if (colmenaIds.length === 0) return new Map();
    const filas = await this.prisma.registroCampo.findMany({
      where: { tipo: 'DIAGNOSTICO', colmenaId: { in: colmenaIds } },
      orderBy: [{ colmenaId: 'asc' }, { fechaEvento: 'desc' }],
      distinct: ['colmenaId'],
      include: { enmiendas: { orderBy: { creadoEn: 'asc' }, select: { correcciones: true } } },
    });

    const resultado = new Map<
      string,
      {
        temperamento: ProductividadColmenaVista['temperamento'];
        estadoCamaraCria: ProductividadColmenaVista['estadoCamaraCria'];
      }
    >();
    for (const f of filas) {
      const v = aplicarCorrecciones(valoresDeFila(f), f.enmiendas).valores;
      if (v.tipo === 'DIAGNOSTICO') {
        resultado.set(f.colmenaId, {
          temperamento: v.temperamento,
          estadoCamaraCria: v.estadoCamaraCria,
        });
      }
    }
    return resultado;
  }
}
