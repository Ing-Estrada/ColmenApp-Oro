import { BadRequestException, Injectable } from '@nestjs/common';
import {
  ESTADOS_COLMENA,
  ETIQUETAS,
  type EstadoColmena,
  type FilaImportacionVista,
  type ImportarColmenas,
  type ResultadoImportacionVista,
  type UsuarioSesion,
  esquemaCodigoColmena,
} from '@colmenapp/shared';
import { AuditoriaServicio } from '../../infraestructura/auditoria/auditoria.servicio';
import {
  ArchivoNoValido,
  type FilaLeida,
  leerHojaColmenas,
  normalizar,
} from '../../infraestructura/importacion/hoja-colmenas';
import { PrismaServicio } from '../../infraestructura/prisma/prisma.servicio';
import type { ContextoPeticion } from '../../presentacion/peticion';
import { aFechaCalendario } from './estructura.servicio';

/** Holgado frente a las 200 colmenas previstas; evita procesar una hoja equivocada enorme. */
const MAXIMO_FILAS = 1_000;

const ESTADO_POR_ETIQUETA = new Map<string, EstadoColmena>(
  ESTADOS_COLMENA.flatMap((e) => [
    [normalizar(ETIQUETAS.estadoColmena[e]), e],
    [normalizar(e.replaceAll('_', ' ')), e],
  ]),
);

const MESES_TEXTO = 'Use el formato dd/mm/aaaa.';

/** Fecha de una celda: fecha de Excel, «dd/mm/aaaa» o «aaaa-mm-dd». */
function leerFecha(valor: string | Date): { dia: string } | { error: string } {
  if (valor instanceof Date) {
    if (Number.isNaN(valor.getTime()))
      return { error: `Fecha de instalación no válida. ${MESES_TEXTO}` };
    // Excel guarda el día a medianoche UTC: la parte de fecha en UTC es el día escrito.
    return { dia: valor.toISOString().slice(0, 10) };
  }
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  const local = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(valor);
  const partes = iso
    ? { a: iso[1], m: iso[2], d: iso[3] }
    : local
      ? { a: local[3], m: local[2]?.padStart(2, '0'), d: local[1]?.padStart(2, '0') }
      : null;
  if (!partes) return { error: `Fecha de instalación «${valor}» no reconocida. ${MESES_TEXTO}` };
  const dia = `${String(partes.a)}-${String(partes.m)}-${String(partes.d)}`;
  const fecha = new Date(`${dia}T00:00:00.000Z`);
  if (Number.isNaN(fecha.getTime()) || fecha.toISOString().slice(0, 10) !== dia) {
    return { error: `La fecha de instalación «${valor}» no existe en el calendario.` };
  }
  if (fecha.getTime() > Date.now()) {
    return { error: 'La fecha de instalación no puede ser futura.' };
  }
  return { dia };
}

function texto(valor: string | Date | undefined): string {
  if (valor === undefined) return '';
  return valor instanceof Date ? valor.toISOString().slice(0, 10) : valor.trim();
}

function textoOpcional(valor: string | Date | undefined, maximo: number): string | null {
  const t = texto(valor);
  return t ? t.slice(0, maximo) : null;
}

/**
 * Carga inicial de colmenas desde Excel (RF-14).
 *
 * Dos pasos, con la misma petición: sin `confirmar` devuelve la vista previa
 * fila por fila; con `confirmar` crea todo en una sola transacción, o nada si
 * alguna fila tiene un error. Cada colmena creada deja en la bitácora el
 * archivo, la hoja y la fila de donde salió, como pide la sección 5 del SRS.
 */
@Injectable()
export class ImportacionColmenasServicio {
  constructor(
    private readonly prisma: PrismaServicio,
    private readonly auditoria: AuditoriaServicio,
  ) {}

  async importar(
    datos: ImportarColmenas,
    autor: UsuarioSesion,
    contexto: ContextoPeticion,
  ): Promise<ResultadoImportacionVista> {
    let hoja: Awaited<ReturnType<typeof leerHojaColmenas>>;
    try {
      hoja = await leerHojaColmenas(Buffer.from(datos.contenidoBase64, 'base64'));
    } catch (error) {
      if (error instanceof ArchivoNoValido) throw new BadRequestException(error.message);
      throw error;
    }

    if (hoja.filas.length === 0) {
      throw new BadRequestException(`La hoja «${hoja.hoja}» no tiene filas con colmenas.`);
    }
    if (hoja.filas.length > MAXIMO_FILAS) {
      throw new BadRequestException(
        `La hoja tiene ${String(hoja.filas.length)} filas; el máximo es ${String(MAXIMO_FILAS)}.`,
      );
    }

    const [apiarios, colmenas] = await Promise.all([
      this.prisma.apiario.findMany({ select: { id: true, nombre: true, activo: true } }),
      this.prisma.colmena.findMany({
        select: { codigo: true, apiario: { select: { nombre: true } } },
      }),
    ]);
    const apiarioPorNombre = new Map(apiarios.map((a) => [normalizar(a.nombre), a]));
    const colmenaPorCodigo = new Map(colmenas.map((c) => [c.codigo, c.apiario.nombre]));

    const filas = this.revisar(hoja.filas, apiarioPorNombre, colmenaPorCodigo);
    const conErrores = filas.filter((f) => f.errores.length > 0).length;
    const apiariosNuevos = [
      ...new Map(
        filas
          .filter((f) => f.apiario && !apiarioPorNombre.has(normalizar(f.apiario)))
          .map((f) => [normalizar(f.apiario), f.apiario]),
      ).values(),
    ];

    const base = {
      nombreArchivo: datos.nombreArchivo,
      hoja: hoja.hoja,
      filas,
      validas: filas.length - conErrores,
      conErrores,
      apiariosNuevos,
    };

    if (!datos.confirmar) return { ...base, confirmado: false, colmenasCreadas: 0 };

    if (conErrores > 0) {
      throw new BadRequestException(
        'Hay filas con errores. Corríjalas en el archivo y vuelva a cargarlo: no se importó nada.',
      );
    }

    const creadas = await this.prisma.$transaction(
      async (tx) => {
        const idPorNombre = new Map(apiarios.map((a) => [normalizar(a.nombre), a.id]));
        const apiariosCreados: { id: string; nombre: string }[] = [];
        for (const nombre of apiariosNuevos) {
          const apiario = await tx.apiario.create({
            data: { nombre },
            select: { id: true, nombre: true },
          });
          idPorNombre.set(normalizar(nombre), apiario.id);
          apiariosCreados.push(apiario);
        }

        const colmenasCreadas: { id: string; codigo: string; fila: number }[] = [];
        for (const f of filas) {
          const apiarioId = idPorNombre.get(normalizar(f.apiario));
          if (!apiarioId) throw new Error(`Apiario sin resolver: ${f.apiario}`);
          const colmena = await tx.colmena.create({
            data: {
              codigo: f.codigo,
              apiarioId,
              estado: f.estado ?? 'ACTIVA',
              instaladaEn: f.instaladaEn ? aFechaCalendario(f.instaladaEn) : null,
              origen: f.origen,
              notas: f.notas,
            },
            select: { id: true, codigo: true },
          });
          colmenasCreadas.push({ ...colmena, fila: f.fila });
        }
        return { apiarios: apiariosCreados, colmenas: colmenasCreadas };
        // Holgura para unos cientos de filas en un servidor modesto.
      },
      { timeout: 60_000 },
    );

    const origen = { archivo: datos.nombreArchivo, hoja: hoja.hoja };
    for (const a of creadas.apiarios) {
      await this.auditoria.asentar({
        actorId: autor.id,
        accion: 'CREACION',
        entidad: 'apiario',
        entidadId: a.id,
        detalle: { nombre: a.nombre, origen: 'importacion', ...origen },
        ...contexto,
      });
    }
    for (const c of creadas.colmenas) {
      await this.auditoria.asentar({
        actorId: autor.id,
        accion: 'CREACION',
        entidad: 'colmena',
        entidadId: c.id,
        detalle: { codigo: c.codigo, origen: 'importacion', ...origen, fila: c.fila },
        ...contexto,
      });
    }

    return { ...base, confirmado: true, colmenasCreadas: creadas.colmenas.length };
  }

  private revisar(
    leidas: FilaLeida[],
    apiarioPorNombre: Map<string, { nombre: string; activo: boolean }>,
    colmenaPorCodigo: Map<string, string>,
  ): FilaImportacionVista[] {
    const primeraFilaDeCodigo = new Map<string, number>();

    return leidas.map(({ fila, valores }) => {
      const errores: string[] = [];

      const apiario = texto(valores.apiario).slice(0, 120);
      if (!apiario) errores.push('Falta el apiario.');
      const existente = apiario ? apiarioPorNombre.get(normalizar(apiario)) : undefined;
      if (existente && !existente.activo) {
        errores.push(`El apiario «${existente.nombre}» está desactivado.`);
      }

      let codigo = '';
      const codigoLeido = texto(valores.codigo);
      if (!codigoLeido) {
        errores.push('Falta el código de la colmena.');
      } else {
        const r = esquemaCodigoColmena.safeParse(codigoLeido);
        if (!r.success) {
          errores.push(`Código «${codigoLeido}»: ${r.error.issues[0]?.message ?? 'no válido'}.`);
        } else {
          codigo = r.data;
          const repetida = primeraFilaDeCodigo.get(codigo);
          if (repetida !== undefined) {
            errores.push(`El código ${codigo} ya aparece en la fila ${String(repetida)}.`);
          } else {
            primeraFilaDeCodigo.set(codigo, fila);
          }
          const enSistema = colmenaPorCodigo.get(codigo);
          if (enSistema !== undefined) {
            errores.push(`Ya existe la colmena ${codigo} en el apiario «${enSistema}».`);
          }
        }
      }

      let estado: EstadoColmena | null = null;
      const estadoLeido = texto(valores.estado);
      if (estadoLeido) {
        estado = ESTADO_POR_ETIQUETA.get(normalizar(estadoLeido)) ?? null;
        if (!estado) {
          const validos = ESTADOS_COLMENA.map((e) => ETIQUETAS.estadoColmena[e]).join(', ');
          errores.push(`Estado «${estadoLeido}» no reconocido. Use: ${validos}.`);
        }
      }

      let instaladaEn: string | null = null;
      if (valores.instaladaEn !== undefined) {
        const r = leerFecha(valores.instaladaEn);
        if ('error' in r) errores.push(r.error);
        else instaladaEn = r.dia;
      }

      return {
        fila,
        apiario: existente?.nombre ?? apiario,
        codigo: codigo || codigoLeido,
        estado: estado ?? (estadoLeido ? null : 'ACTIVA'),
        instaladaEn,
        origen: textoOpcional(valores.origen, 120),
        notas: textoOpcional(valores.notas, 2_000),
        errores,
      };
    });
  }
}
