import { Injectable } from '@nestjs/common';
import {
  ESTADOS_COLMENA_RETIRADA,
  type NecesidadVista,
  type NecesidadesApiarioVista,
  type ReporteNecesidadesVista,
  type ValoresRegistro,
  aplicarCorrecciones,
} from '@colmenapp/shared';
import { PrismaServicio } from '../../infraestructura/prisma/prisma.servicio';
import { valoresDeFila } from '../registros/valores-registro';

/** Lo que necesita el cálculo de una colmena: su apiario y su último diagnóstico vigente. */
export interface ColmenaParaNecesidades {
  readonly apiarioId: string;
  readonly apiarioNombre: string;
  readonly codigo: string;
  readonly ultimoDiagnostico: { readonly fecha: Date; readonly valores: ValoresRegistro } | null;
}

export const NECESIDAD_ALIMENTACION = 'Alimentación (reservas de miel escasas o nulas)';

/**
 * Objetivo 1 del formulario: «se sabrá qué necesita con respecto a
 * materiales, cera, núcleos, vitaminas, replicación y otras labores».
 *
 * Por apiario, junta lo que el registrador anotó como faltante en el ÚLTIMO
 * diagnóstico de cada colmena activa (cera estampada, núcleo, vitaminas,
 * alza…) y señala la alimentación cuando las reservas de miel quedaron
 * escasas o nulas. Es una lista para preparar la próxima visita, no un
 * inventario: cada línea dice cuántas colmenas y cuáles.
 *
 * Función pura para poder probarla sin base de datos.
 */
export function resumirNecesidades(
  colmenas: readonly ColmenaParaNecesidades[],
): NecesidadesApiarioVista[] {
  const porApiario = new Map<
    string,
    {
      nombre: string;
      activas: number;
      conDiagnostico: number;
      masAntiguo: Date | null;
      necesidades: Map<
        string,
        { etiqueta: string; origen: NecesidadVista['origen']; colmenas: Set<string> }
      >;
    }
  >();

  for (const c of colmenas) {
    let apiario = porApiario.get(c.apiarioId);
    if (!apiario) {
      apiario = {
        nombre: c.apiarioNombre,
        activas: 0,
        conDiagnostico: 0,
        masAntiguo: null,
        necesidades: new Map(),
      };
      porApiario.set(c.apiarioId, apiario);
    }
    apiario.activas += 1;

    const diagnostico = c.ultimoDiagnostico;
    if (!diagnostico || diagnostico.valores.tipo !== 'DIAGNOSTICO') continue;
    apiario.conDiagnostico += 1;
    if (!apiario.masAntiguo || diagnostico.fecha < apiario.masAntiguo) {
      apiario.masAntiguo = diagnostico.fecha;
    }

    const anotar = (etiqueta: string, origen: NecesidadVista['origen']) => {
      // «Cera estampada» y «cera estampada » son la misma necesidad.
      const clave = `${origen}:${etiqueta.trim().toLocaleLowerCase('es-CO')}`;
      const previa = apiario.necesidades.get(clave);
      if (previa) previa.colmenas.add(c.codigo);
      else
        apiario.necesidades.set(clave, {
          etiqueta: etiqueta.trim(),
          origen,
          colmenas: new Set([c.codigo]),
        });
    };

    for (const faltante of diagnostico.valores.faltantes) {
      if (faltante.trim()) anotar(faltante, 'faltante');
    }
    if (
      diagnostico.valores.reservasMiel === 'ESCASA' ||
      diagnostico.valores.reservasMiel === 'NULA'
    ) {
      anotar(NECESIDAD_ALIMENTACION, 'alimentacion');
    }
  }

  return [...porApiario.entries()]
    .map(([apiarioId, a]) => ({
      apiarioId,
      apiarioNombre: a.nombre,
      colmenasActivas: a.activas,
      colmenasConDiagnostico: a.conDiagnostico,
      diagnosticoMasAntiguo: a.masAntiguo?.toISOString() ?? null,
      necesidades: [...a.necesidades.values()]
        .map((n) => ({
          necesidad: n.etiqueta,
          origen: n.origen,
          colmenas: [...n.colmenas].sort((x, y) => x.localeCompare(y, 'es-CO', { numeric: true })),
        }))
        .sort(
          (x, y) =>
            y.colmenas.length - x.colmenas.length ||
            x.necesidad.localeCompare(y.necesidad, 'es-CO'),
        ),
    }))
    .sort((x, y) => x.apiarioNombre.localeCompare(y.apiarioNombre, 'es-CO'));
}

@Injectable()
export class NecesidadesConsulta {
  constructor(private readonly prisma: PrismaServicio) {}

  async calcular(apiarioId?: string): Promise<ReporteNecesidadesVista> {
    const colmenas = await this.prisma.colmena.findMany({
      where: {
        estado: { notIn: [...ESTADOS_COLMENA_RETIRADA] },
        apiario: { activo: true, ...(apiarioId ? { id: apiarioId } : {}) },
      },
      select: { id: true, codigo: true, apiario: { select: { id: true, nombre: true } } },
    });

    // El último diagnóstico de cada colmena, con sus correcciones.
    const diagnosticos = await this.prisma.registroCampo.findMany({
      where: { tipo: 'DIAGNOSTICO', colmenaId: { in: colmenas.map((c) => c.id) } },
      orderBy: [{ colmenaId: 'asc' }, { fechaEvento: 'desc' }],
      distinct: ['colmenaId'],
      include: { enmiendas: { orderBy: { creadoEn: 'asc' }, select: { correcciones: true } } },
    });
    const ultimo = new Map(
      diagnosticos.map((d) => [
        d.colmenaId,
        {
          fecha: d.fechaEvento,
          valores: aplicarCorrecciones(valoresDeFila(d), d.enmiendas).valores,
        },
      ]),
    );

    return {
      generadoEn: new Date().toISOString(),
      apiarios: resumirNecesidades(
        colmenas.map((c) => ({
          apiarioId: c.apiario.id,
          apiarioNombre: c.apiario.nombre,
          codigo: c.codigo,
          ultimoDiagnostico: ultimo.get(c.id) ?? null,
        })),
      ),
    };
  }
}
