import Dexie, { type EntityTable } from 'dexie';
import type {
  ColmenaCampo,
  Coordenadas,
  Enmienda,
  RegistroCampo,
  TipoRegistro,
} from '@colmenapp/shared';
import { nuevoUuid } from './uuid';

/**
 * Base de datos local del dispositivo (RNF-02, RNF-03).
 *
 * No es una caché. Es el almacenamiento autoritativo en el momento de la
 * captura: el apicultor recibe la confirmación «Guardado en el dispositivo»
 * cuando el dato queda aquí, sin esperar a la red. Ver
 * `docs/05-estrategia-offline-y-sincronizacion.md`.
 *
 * Se usa IndexedDB y no `localStorage` porque este último es sincrónico, está
 * limitado a unos 5 MB y solo almacena cadenas de texto.
 */

export type EstadoLocal = 'PENDIENTE' | 'ENVIANDO' | 'SINCRONIZADO' | 'REQUIERE_REVISION';

export interface RegistroLocal {
  /** Mismo UUID que `idCliente`: es la clave de idempotencia del servidor. */
  idCliente: string;
  datos: RegistroCampo;
  estado: EstadoLocal;
  intentos: number;
  /** Momento del próximo reintento, según la espera exponencial. */
  reintentarEn: number | null;
  mensajeError: string | null;
  /** Identificador asignado por el servidor tras la aceptación. */
  registroIdServidor: string | null;
  creadoEn: number;
  sincronizadoEn: number | null;
}

/** Corrección de un registro (RF-07), en la misma cola que los registros. */
export interface EnmiendaLocal {
  idCliente: string;
  datos: Enmienda;
  estado: EstadoLocal;
  intentos: number;
  reintentarEn: number | null;
  mensajeError: string | null;
  creadoEn: number;
  sincronizadoEn?: number | null;
}

/** Catálogo descargado para poder operar sin red. */
/**
 * RF-01 · Colmena marcada en el teléfono durante la visita inicial. Vive en
 * esta tabla hasta que el servidor la confirma, y mientras tanto también en
 * `colmenas`, para que se pueda inspeccionar de inmediato sin señal.
 */
export interface AltaColmenaLocal {
  idCliente: string;
  datos: ColmenaCampo;
  apiarioNombre: string;
  estado: EstadoLocal;
  intentos: number;
  reintentarEn: number | null;
  mensajeError: string | null;
  creadoEn: number;
  sincronizadoEn: number | null;
}

export interface ColmenaLocal {
  id: string;
  codigo: string;
  apiarioId: string;
  apiarioNombre: string;
  estado: string;
  /** Último registro conocido por el servidor (de cualquier dispositivo). */
  ultimoRegistro?: string | null;
  actualizadoEn: number;
}

export interface ApiarioLocal {
  id: string;
  nombre: string;
  vereda: string | null;
  latitud: number | null;
  longitud: number | null;
  actualizadoEn: number;
}

export interface TareaLocal {
  id: string;
  descripcion: string;
  apiarioId: string | null;
  apiarioNombre: string | null;
  colmenaId: string | null;
  colmenaCodigo: string | null;
  fechaObjetivo: string;
  estado: string;
  actualizadoEn: number;
}

/**
 * Registro a medio hacer (docs/12, sección 4): la inspección por pasos, la
 * cosecha o la sanidad. Se guarda mientras se captura: un teléfono que se
 * bloquea, una llamada o un cierre de la aplicación no cuestan lo ya
 * capturado. Al completarse se convierte en un registro de la cola y el
 * borrador desaparece, en la misma transacción. Hay a lo sumo uno por colmena
 * y tipo.
 */
export interface BorradorRegistro {
  /** Será el `idCliente` del registro: la idempotencia empieza en el borrador. */
  id: string;
  colmenaId: string;
  tipo: TipoRegistro;
  /** Último paso visitado de la inspección, para reanudar donde se dejó. */
  paso: number;
  /** Campos capturados hasta ahora; cada formulario conoce su forma. */
  valores: Record<string, unknown>;
  coordenadas: Coordenadas | null;
  /** Inicio de la visita: será la fecha del evento. */
  iniciadoEn: string;
  actualizadoEn: number;
}

export interface MetadatoSincronizacion {
  /**
   * `perfil` guarda nombre, usuario y rol de quien inició sesión, para que la
   * aplicación abra sin red durante la jornada (RF-06). No guarda tokens ni
   * contraseñas (docs/04, sección 7).
   */
  clave: 'ultimaDescargaCatalogo' | 'dispositivoId' | 'perfil';
  valor: string;
}

class BaseDatosColmenApp extends Dexie {
  registros!: EntityTable<RegistroLocal, 'idCliente'>;
  enmiendas!: EntityTable<EnmiendaLocal, 'idCliente'>;
  colmenas!: EntityTable<ColmenaLocal, 'id'>;
  apiarios!: EntityTable<ApiarioLocal, 'id'>;
  tareas!: EntityTable<TareaLocal, 'id'>;
  metadatos!: EntityTable<MetadatoSincronizacion, 'clave'>;
  borradores!: EntityTable<BorradorRegistro, 'id'>;
  altasColmena!: EntityTable<AltaColmenaLocal, 'idCliente'>;

  constructor() {
    super('colmenapp-oro');

    this.version(1).stores({
      // Los índices compuestos sirven a la cola: buscar lo pendiente cuya
      // hora de reintento ya pasó es la consulta más frecuente del trabajador
      // de sincronización.
      registros: 'idCliente, estado, [estado+reintentarEn], creadoEn',
      enmiendas: 'idCliente, estado, [estado+reintentarEn], creadoEn',
      colmenas: 'id, codigo, apiarioId',
      apiarios: 'id, nombre',
      tareas: 'id, apiarioId, colmenaId, [estado+fechaObjetivo]',
      metadatos: 'clave',
    });

    // Versión 2: borradores de inspección. Dexie agrega la tabla sin tocar
    // las demás; lo que ya hay en el teléfono se conserva.
    this.version(2).stores({
      borradores: 'id, colmenaId, actualizadoEn',
    });

    this.version(3).stores({
      altasColmena: 'idCliente, estado, [estado+reintentarEn], creadoEn',
    });
  }
}

export const bdLocal = new BaseDatosColmenApp();

/**
 * Solicita almacenamiento persistente al navegador.
 *
 * Sin esto, el navegador puede desalojar IndexedDB bajo presión de espacio, y
 * con ello los registros de una jornada de campo aún sin sincronizar. El
 * navegador puede negar la solicitud; el valor devuelto permite advertir al
 * usuario en lugar de asumir que el dato está a salvo.
 */
export async function solicitarAlmacenamientoPersistente(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false;
  if (await navigator.storage.persisted()) return true;
  return navigator.storage.persist();
}

/** Identificador estable del dispositivo, para diagnóstico y auditoría. */
export async function obtenerDispositivoId(): Promise<string> {
  const existente = await bdLocal.metadatos.get('dispositivoId');
  if (existente) return existente.valor;

  const nuevo = nuevoUuid();
  await bdLocal.metadatos.put({ clave: 'dispositivoId', valor: nuevo });
  return nuevo;
}

/**
 * Guarda un registro capturado en campo y devuelve de inmediato.
 *
 * Esta función es el punto donde el sistema cumple su promesa central: a
 * partir de aquí el dato está a salvo y el apicultor puede cerrar la colmena,
 * haya red o no.
 */
export async function guardarRegistroLocal(datos: RegistroCampo): Promise<void> {
  await bdLocal.registros.put({
    idCliente: datos.idCliente,
    datos,
    estado: 'PENDIENTE',
    intentos: 0,
    reintentarEn: Date.now(),
    mensajeError: null,
    registroIdServidor: null,
    creadoEn: Date.now(),
    sincronizadoEn: null,
  });
}

/**
 * Guarda una corrección en el dispositivo (RF-07). Como el registro, queda a
 * salvo de inmediato y se envía cuando haya señal; el original no se toca.
 */
export async function guardarEnmiendaLocal(datos: Enmienda): Promise<void> {
  await bdLocal.enmiendas.put({
    idCliente: datos.idCliente,
    datos,
    estado: 'PENDIENTE',
    intentos: 0,
    reintentarEn: Date.now(),
    mensajeError: null,
    creadoEn: Date.now(),
    sincronizadoEn: null,
  });
}

/** Lo que falta por enviar y lo rechazado, sumando registros y correcciones. */
/** Error de una alta que el apicultor puede corregir en el mismo formulario. */
export class AltaColmenaInvalida extends Error {}

/**
 * Guarda la colmena marcada en campo y la deja lista para inspeccionar.
 * El código se compara con todo el catálogo del teléfono, sin distinguir
 * mayúsculas, porque en el servidor es único en toda la asociación.
 */
export async function guardarAltaColmenaLocal(
  datos: ColmenaCampo,
  apiarioNombre: string,
): Promise<ColmenaLocal> {
  const colmena: ColmenaLocal = {
    id: datos.idCliente,
    codigo: datos.codigo,
    apiarioId: datos.apiarioId,
    apiarioNombre,
    estado: 'ACTIVA',
    ultimoRegistro: null,
    actualizadoEn: Date.now(),
  };
  await bdLocal.transaction('rw', [bdLocal.colmenas, bdLocal.altasColmena], async () => {
    const codigo = datos.codigo.toLocaleUpperCase('es-CO');
    const repetida = await bdLocal.colmenas
      .filter((c) => c.codigo.toLocaleUpperCase('es-CO') === codigo)
      .first();
    if (repetida) {
      throw new AltaColmenaInvalida(
        `Ya hay una colmena ${repetida.codigo} en ${repetida.apiarioNombre}. Revise el rótulo.`,
      );
    }
    await bdLocal.altasColmena.put({
      idCliente: datos.idCliente,
      datos,
      apiarioNombre,
      estado: 'PENDIENTE',
      intentos: 0,
      reintentarEn: Date.now(),
      mensajeError: null,
      creadoEn: Date.now(),
      sincronizadoEn: null,
    });
    await bdLocal.colmenas.put(colmena);
  });
  return colmena;
}

export async function contarCola(): Promise<{ porEnviar: number; revision: number }> {
  const tablas = [bdLocal.registros, bdLocal.enmiendas, bdLocal.altasColmena] as const;
  const conteos = await Promise.all(
    tablas.flatMap((t) => [
      t.where('estado').anyOf('PENDIENTE', 'ENVIANDO').count(),
      t.where('estado').equals('REQUIERE_REVISION').count(),
    ]),
  );
  const suma = (inicio: number) =>
    conteos.filter((_, i) => i % 2 === inicio).reduce((a, b) => a + b, 0);
  return { porEnviar: suma(0), revision: suma(1) };
}

/** Conteo por estado, para el indicador de la interfaz. */
export async function contarPorEstado(): Promise<Record<EstadoLocal, number>> {
  const todos = await bdLocal.registros.toArray();
  const conteo: Record<EstadoLocal, number> = {
    PENDIENTE: 0,
    ENVIANDO: 0,
    SINCRONIZADO: 0,
    REQUIERE_REVISION: 0,
  };
  for (const r of todos) conteo[r.estado] += 1;
  return conteo;
}

/**
 * Purga local de registros ya sincronizados.
 *
 * Se conservan 90 días en el dispositivo para que el apicultor pueda
 * consultar el historial reciente de una colmena en campo sin conexión. El
 * servidor conserva el año completo que el cliente solicitó.
 */
export async function purgarSincronizadosAntiguos(dias = 90): Promise<number> {
  const limite = Date.now() - dias * 86_400_000;
  const registros = await bdLocal.registros
    .where('estado')
    .equals('SINCRONIZADO')
    .and((r) => r.sincronizadoEn !== null && r.sincronizadoEn < limite)
    .delete();
  const enmiendas = await bdLocal.enmiendas
    .where('estado')
    .equals('SINCRONIZADO')
    .and((e) => typeof e.sincronizadoEn === 'number' && e.sincronizadoEn < limite)
    .delete();
  return registros + enmiendas;
}
