import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  type ElementoLote,
  type LoteSincronizacion,
  type RegistroCampo,
  type RespuestaSincronizacion,
  coordenadaEsVerosimil,
} from '@colmenapp/shared';
import { PrismaServicio } from '../../infraestructura/prisma/prisma.servicio';
import { AuditoriaServicio } from '../../infraestructura/auditoria/auditoria.servicio';

/** Código de PostgreSQL para violación de restricción de unicidad. */
const VIOLACION_UNICIDAD = 'P2002';
/** Código de Prisma para violación de clave foránea. */
const VIOLACION_CLAVE_FORANEA = 'P2003';

interface Actor {
  readonly id: string;
  readonly direccionIp?: string | undefined;
  readonly agenteUsuario?: string | undefined;
}

/**
 * Recibe un lote capturado en campo y lo persiste (RNF-02).
 *
 * El punto central del diseño: **cada elemento se procesa en su propia
 * transacción, no el lote completo en una sola.**
 *
 * La razón es operativa. Un lote puede traer tres jornadas de trabajo
 * acumuladas sin señal. Si un elemento falla —una colmena que el
 * administrador dio de baja entre la captura y el envío— una transacción
 * única haría retroceder los otros ciento diecinueve registros, que son
 * perfectamente válidos y costaron varios desplazamientos al apiario. El
 * apicultor vería «error de sincronización» sin forma de saber qué pasó.
 *
 * Procesando elemento por elemento, lo válido entra, lo inválido se informa
 * con su motivo y pasa a la bandeja de revisión del dispositivo, y nada se
 * descarta en silencio.
 */
@Injectable()
export class SincronizarLoteCasoUso {
  private readonly registro = new Logger(SincronizarLoteCasoUso.name);

  constructor(
    private readonly prisma: PrismaServicio,
    private readonly auditoria: AuditoriaServicio,
  ) {}

  async ejecutar(lote: LoteSincronizacion, actor: Actor): Promise<RespuestaSincronizacion> {
    const resultados: RespuestaSincronizacion['resultados'] = [];
    let aceptados = 0;
    let duplicados = 0;
    let rechazados = 0;

    for (const elemento of lote.elementos) {
      const idCliente = elemento.datos.idCliente;

      try {
        const registroId = await this.persistirElemento(elemento, actor);
        resultados.push({ idCliente, resultado: 'ACEPTADO', registroId });
        aceptados += 1;
      } catch (error) {
        const clasificacion = this.clasificar(error);

        if (clasificacion === 'DUPLICADO') {
          // No es un error. El servidor ya tiene este idCliente, de modo que
          // el dato está a salvo y el cliente puede retirarlo de la cola con
          // la misma confianza que si lo hubiera creado ahora. Tratarlo como
          // error llevaría al dispositivo a reintentar indefinidamente.
          const existente = await this.prisma.registroCampo.findUnique({
            where: { idCliente },
            select: { id: true },
          });
          resultados.push({
            idCliente,
            resultado: 'DUPLICADO',
            ...(existente ? { registroId: existente.id } : {}),
          });
          duplicados += 1;
          continue;
        }

        resultados.push({
          idCliente,
          resultado: 'RECHAZADO',
          mensaje: clasificacion.mensaje,
        });
        rechazados += 1;

        this.registro.warn(
          {
            idCliente,
            dispositivoId: lote.dispositivoId,
            motivo: clasificacion.mensaje,
          },
          'Elemento de sincronización rechazado',
        );
      }
    }

    await this.auditoria.asentar({
      actorId: actor.id,
      accion: 'CREACION',
      entidad: 'lote_sincronizacion',
      entidadId: lote.dispositivoId,
      direccionIp: actor.direccionIp,
      agenteUsuario: actor.agenteUsuario,
      dispositivoId: lote.dispositivoId,
      detalle: { aceptados, duplicados, rechazados, total: lote.elementos.length },
    });

    return {
      recibidoEn: new Date().toISOString(),
      aceptados,
      duplicados,
      rechazados,
      resultados,
    };
  }

  private async persistirElemento(elemento: ElementoLote, actor: Actor): Promise<string> {
    if (elemento.operacion === 'ENMENDAR_REGISTRO') {
      const enmienda = await this.prisma.enmienda.create({
        data: {
          idCliente: elemento.datos.idCliente,
          registroOriginalId: elemento.datos.registroOriginalId,
          autorId: actor.id,
          motivo: elemento.datos.motivo,
          correcciones: elemento.datos.correcciones as Prisma.InputJsonValue,
          capturadoEn: new Date(elemento.datos.capturadoEn),
        },
        select: { id: true },
      });
      return enmienda.id;
    }

    const datos = elemento.datos;
    const coordenadas = datos.coordenadas;

    // La verosimilitud se evalúa aquí y no en el cliente: es una regla del
    // servidor y debe quedar asentada junto al dato. Un punto improbable NO
    // bloquea el registro —perder el dato de campo es peor que almacenarlo
    // marcado— pero queda señalado para revisión del administrador.
    const ubicacionVerosimil = coordenadas ? coordenadaEsVerosimil(coordenadas) : null;

    const registro = await this.prisma.registroCampo.create({
      data: {
        idCliente: datos.idCliente,
        tipo: datos.tipo,
        colmenaId: datos.colmenaId,
        registradoPorId: actor.id,
        fechaEvento: new Date(datos.fechaEvento),
        capturadoEn: new Date(datos.capturadoEn),
        latitud: coordenadas?.latitud ?? null,
        longitud: coordenadas?.longitud ?? null,
        precisionMetros: coordenadas?.precisionMetros ?? null,
        ubicacionVerosimil,
        notas: datos.notas ?? null,
        ...this.camposDelTipo(datos),
      },
      select: { id: true },
    });

    return registro.id;
  }

  /**
   * Proyecta los campos propios de cada tipo. La unión discriminada de
   * `packages/shared` garantiza en tiempo de compilación que cada rama acceda
   * solo a los campos que su tipo posee; las restricciones CHECK de la
   * migración 0002 lo garantizan en tiempo de ejecución.
   */
  private camposDelTipo(datos: RegistroCampo) {
    switch (datos.tipo) {
      case 'DIAGNOSTICO':
        return {
          estadoCamaraCria: datos.estadoCamaraCria,
          numeroCuadros: datos.numeroCuadros,
          postura: datos.postura,
          reservasMiel: datos.reservasMiel,
          temperamento: datos.temperamento,
          faltantes: datos.faltantes ?? [],
        };
      case 'COSECHA':
        return {
          producto: datos.producto,
          cantidadKg: new Prisma.Decimal(datos.cantidadKg),
          tipoMiel: datos.tipoMiel ?? null,
        };
      case 'SANIDAD':
        return {
          productoAplicado: datos.productoAplicado,
          motivo: datos.motivo,
          dosis: new Prisma.Decimal(datos.dosis),
          unidadDosis: datos.unidadDosis,
          diasRetiro: datos.diasRetiro ?? null,
        };
    }
  }

  private clasificar(error: unknown): 'DUPLICADO' | { mensaje: string } {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === VIOLACION_UNICIDAD) return 'DUPLICADO';
      if (error.code === VIOLACION_CLAVE_FORANEA) {
        return {
          mensaje:
            'La colmena de este registro ya no existe en el sistema. ' +
            'Revise el registro y vuelva a asignarlo.',
        };
      }
      // Violación de restricción CHECK: el dato pasó la validación del
      // cliente pero no la de la base de datos. Señal de que un esquema de
      // `packages/shared` y su CHECK equivalente divergieron.
      if (error.message.includes('chk_registro')) {
        return {
          mensaje:
            'El registro no cumple las reglas de su tipo. Repórtelo al administrador.',
        };
      }
      return { mensaje: `No se pudo guardar el registro (${error.code}).` };
    }

    return { mensaje: 'No se pudo guardar el registro por un error inesperado.' };
  }
}
