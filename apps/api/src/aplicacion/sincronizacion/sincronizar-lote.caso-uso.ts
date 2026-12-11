import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  type ColmenaCampo,
  type ElementoLote,
  type Enmienda,
  ORIGEN_COLMENA_CAMPO,
  type LoteSincronizacion,
  type RegistroCampo,
  type RespuestaSincronizacion,
  aplicarCorrecciones,
  coordenadaEsVerosimil,
  evaluarVentanaCorreccion,
  validarCorreccion,
} from '@colmenapp/shared';
import { valoresDeFila } from '../registros/valores-registro';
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
 * Rechazo con un motivo que el apicultor puede entender y resolver. Se lanza
 * dentro del procesamiento de un elemento y se convierte en `RECHAZADO` con
 * ese mensaje, sin afectar al resto del lote.
 */
class RechazoElemento extends Error {}

/** El elemento ya estaba en el servidor; lleva el id con el que quedó. */
class ElementoYaRecibido extends Error {
  constructor(readonly id: string) {
    super('Elemento ya recibido');
  }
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
        if (error instanceof ElementoYaRecibido) {
          resultados.push({ idCliente, resultado: 'DUPLICADO', registroId: error.id });
          duplicados += 1;
          continue;
        }
        const clasificacion = this.clasificar(error);

        if (clasificacion === 'DUPLICADO') {
          // No es un error. El servidor ya tiene este idCliente, de modo que
          // el dato está a salvo y el cliente puede retirarlo de la cola con
          // la misma confianza que si lo hubiera creado ahora. Tratarlo como
          // error llevaría al dispositivo a reintentar indefinidamente.
          const existente =
            elemento.operacion === 'ENMENDAR_REGISTRO'
              ? await this.prisma.enmienda.findUnique({
                  where: { idCliente },
                  select: { id: true },
                })
              : elemento.operacion === 'CREAR_COLMENA'
                ? await this.prisma.colmena.findUnique({
                    where: { id: idCliente },
                    select: { id: true },
                  })
                : await this.prisma.registroCampo.findUnique({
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

        if (elemento.operacion === 'ENMENDAR_REGISTRO') {
          // Un intento de corregir el registro de otra persona, o de cambiar
          // un dato que no se puede corregir, es una señal que el
          // administrador debe poder ver en la bitácora.
          await this.auditoria.asentar({
            actorId: actor.id,
            accion: 'INTENTO_MODIFICACION_BLOQUEADO',
            entidad: 'registro_campo',
            entidadId: elemento.datos.idClienteOriginal,
            direccionIp: actor.direccionIp,
            agenteUsuario: actor.agenteUsuario,
            dispositivoId: lote.dispositivoId,
            detalle: { motivo: clasificacion.mensaje },
          });
        }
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
      return this.persistirEnmienda(elemento.datos, actor);
    }
    if (elemento.operacion === 'CREAR_COLMENA') {
      return this.persistirColmena(elemento.datos, actor);
    }

    const datos = elemento.datos;
    const coordenadas = datos.coordenadas;

    // Reenvío de un registro ya recibido. Se consulta antes de insertar en
    // lugar de esperar la violación de unicidad, que dentro de una
    // transacción la invalidaría; la violación sigue cubierta más abajo para
    // el caso de dos envíos simultáneos.
    const previo = await this.prisma.registroCampo.findUnique({
      where: { idCliente: datos.idCliente },
      select: { id: true },
    });
    if (previo) throw new ElementoYaRecibido(previo.id);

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
        acompanante: datos.acompanante || null,
        ...this.camposDelTipo(datos),
      },
      select: { id: true },
    });

    return registro.id;
  }

  /**
   * Enmienda de un registro (RF-07).
   *
   * Tres comprobaciones antes de insertar, todas en el servidor aunque la PWA
   * ya las haga: que el original exista, que sea de quien lo corrige
   * («enmendar un registro propio») y que la corrección, aplicada sobre los
   * valores vigentes, cumpla las reglas del tipo. El original no se toca: lo
   * impide además el trigger de inmutabilidad.
   */
  private async persistirEnmienda(datos: Enmienda, actor: Actor): Promise<string> {
    // Reenvío de una enmienda ya aceptada: se informa como duplicado antes de
    // validarla otra vez contra unos valores que ya la incluyen.
    const previa = await this.prisma.enmienda.findUnique({
      where: { idCliente: datos.idCliente },
      select: { id: true },
    });
    if (previa) throw new ElementoYaRecibido(previa.id);

    const original = await this.prisma.registroCampo.findUnique({
      where: { idCliente: datos.idClienteOriginal },
      include: { enmiendas: { orderBy: { creadoEn: 'asc' }, select: { correcciones: true } } },
    });

    if (!original) {
      throw new RechazoElemento(
        'El registro que intenta corregir no está en el servidor. Si aparece como ' +
          '«Requiere revisión», resuelva primero ese registro.',
      );
    }
    if (original.registradoPorId !== actor.id) {
      throw new RechazoElemento('Solo quien hizo el registro puede corregirlo.');
    }
    // Tabla 5 del formulario: lo anotado en una visita previa no se modifica.
    const ventana = evaluarVentanaCorreccion({
      fechaEventoOriginal: original.fechaEvento,
      capturadaEn: datos.capturadoEn,
      recibidaEn: new Date(),
    });
    if (!ventana.permitida) throw new RechazoElemento(ventana.mensaje);

    const vigentes = aplicarCorrecciones(valoresDeFila(original), original.enmiendas).valores;
    const resultado = validarCorreccion(vigentes, datos.correcciones);
    if (!resultado.valido) throw new RechazoElemento(resultado.mensaje);

    const enmienda = await this.prisma.enmienda.create({
      data: {
        idCliente: datos.idCliente,
        registroOriginalId: original.id,
        autorId: actor.id,
        motivo: datos.motivo,
        correcciones: resultado.correcciones as Prisma.InputJsonValue,
        capturadoEn: new Date(datos.capturadoEn),
      },
      select: { id: true },
    });

    await this.auditoria.asentar({
      actorId: actor.id,
      accion: 'ENMIENDA',
      entidad: 'registro_campo',
      entidadId: original.id,
      direccionIp: actor.direccionIp,
      agenteUsuario: actor.agenteUsuario,
      // Solo los nombres de los campos: el valor vive en la enmienda, que es
      // inmutable; la bitácora guarda la huella del contenido (docs/04, §5).
      detalle: { campos: Object.keys(resultado.correcciones), enmiendaId: enmienda.id },
      payload: datos,
    });

    return enmienda.id;
  }

  /**
   * Colmena marcada en la visita inicial (RF-01, tabla 6 fila 1).
   *
   * El id lo pone el teléfono (`idCliente`) para que los registros hechos
   * sobre la colmena antes de sincronizar ya la referencien. Si el código
   * rotulado ya existe en otra colmena, se rechaza con un motivo claro: dos
   * colmenas con el mismo rótulo romperían la trazabilidad.
   */
  private async persistirColmena(datos: ColmenaCampo, actor: Actor): Promise<string> {
    const previa = await this.prisma.colmena.findUnique({
      where: { id: datos.idCliente },
      select: { id: true },
    });
    if (previa) throw new ElementoYaRecibido(previa.id);

    const apiario = await this.prisma.apiario.findUnique({
      where: { id: datos.apiarioId },
      select: { activo: true },
    });
    if (!apiario?.activo) {
      throw new RechazoElemento(
        'El apiario de esta colmena no existe o fue desactivado. Consulte al administrador.',
      );
    }

    const mismoCodigo = await this.prisma.colmena.findUnique({
      where: { codigo: datos.codigo },
      select: { id: true },
    });
    if (mismoCodigo) {
      throw new RechazoElemento(
        `Ya existe una colmena con el código ${datos.codigo}. Revise el rótulo y márquela de nuevo con otro código.`,
      );
    }

    try {
      await this.prisma.colmena.create({
        data: {
          id: datos.idCliente,
          codigo: datos.codigo,
          apiarioId: datos.apiarioId,
          estado: 'ACTIVA',
          latitud: datos.coordenadas?.latitud ?? null,
          longitud: datos.coordenadas?.longitud ?? null,
          instaladaEn: null,
          origen: ORIGEN_COLMENA_CAMPO,
          notas: datos.notas || null,
        },
        select: { id: true },
      });
    } catch (error) {
      // Dos teléfonos marcaron el mismo código casi a la vez.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === VIOLACION_UNICIDAD
      ) {
        const ahora = await this.prisma.colmena.findUnique({
          where: { id: datos.idCliente },
          select: { id: true },
        });
        if (ahora) throw new ElementoYaRecibido(ahora.id);
        throw new RechazoElemento(`Ya existe una colmena con el código ${datos.codigo}.`);
      }
      throw error;
    }

    await this.auditoria.asentar({
      actorId: actor.id,
      accion: 'CREACION',
      entidad: 'colmena',
      entidadId: datos.idCliente,
      direccionIp: actor.direccionIp,
      agenteUsuario: actor.agenteUsuario,
      detalle: { codigo: datos.codigo, origen: 'campo' },
      payload: datos,
    });

    return datos.idCliente;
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
    if (error instanceof RechazoElemento) return { mensaje: error.message };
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
          mensaje: 'El registro no cumple las reglas de su tipo. Repórtelo al administrador.',
        };
      }
      return { mensaje: `No se pudo guardar el registro (${error.code}).` };
    }

    return { mensaje: 'No se pudo guardar el registro por un error inesperado.' };
  }
}
