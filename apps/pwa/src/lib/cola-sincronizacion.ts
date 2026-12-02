import {
  type ElementoLote,
  type RespuestaSincronizacion,
  POLITICA_REINTENTO,
  calcularEsperaMs,
  esquemaRespuestaSincronizacion,
} from '@colmenapp/shared';
import {
  bdLocal,
  obtenerDispositivoId,
  type EnmiendaLocal,
  type RegistroLocal,
} from './bd-local';
import { URL_API } from './entorno';

/**
 * Cola de salida hacia el servidor (RNF-02).
 *
 * Opera sobre un principio: **nada se descarta en silencio**. Un elemento sale
 * de la cola únicamente cuando el servidor confirma que lo tiene —como
 * `ACEPTADO` o como `DUPLICADO`— o cuando pasa a revisión manual con un motivo
 * visible para el usuario. Un registro de campo cuesta un desplazamiento al
 * apiario; perderlo por un error de red no es aceptable.
 *
 * Ver `docs/05-estrategia-offline-y-sincronizacion.md`.
 */

const TAMANO_LOTE = 100;

let sincronizacionEnCurso = false;

export interface ResultadoSincronizacion {
  readonly intentados: number;
  readonly aceptados: number;
  readonly duplicados: number;
  readonly rechazados: number;
  readonly fallidosPorRed: number;
}

/**
 * Procesa la cola. Es segura de llamar varias veces: si ya hay una
 * sincronización en curso, retorna sin hacer nada en lugar de enviar el mismo
 * lote dos veces en paralelo.
 */
export async function sincronizar(
  obtenerToken: () => Promise<string | null>,
): Promise<ResultadoSincronizacion> {
  const vacio: ResultadoSincronizacion = {
    intentados: 0,
    aceptados: 0,
    duplicados: 0,
    rechazados: 0,
    fallidosPorRed: 0,
  };

  if (sincronizacionEnCurso) return vacio;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return vacio;

  const token = await obtenerToken();
  if (!token) return vacio;

  sincronizacionEnCurso = true;

  try {
    const pendientes = await obtenerPendientes();
    if (pendientes.registros.length === 0 && pendientes.enmiendas.length === 0) return vacio;

    const elementos: ElementoLote[] = [
      ...pendientes.registros.map(
        (r): ElementoLote => ({ operacion: 'CREAR_REGISTRO', datos: r.datos }),
      ),
      ...pendientes.enmiendas.map(
        (e): ElementoLote => ({ operacion: 'ENMENDAR_REGISTRO', datos: e.datos }),
      ),
    ];

    const idsEnEnvio = [
      ...pendientes.registros.map((r) => r.idCliente),
      ...pendientes.enmiendas.map((e) => e.idCliente),
    ];

    await marcarEnviando(idsEnEnvio);

    try {
      const respuesta = await enviarLote(elementos, token);
      return await aplicarRespuesta(respuesta, elementos.length);
    } catch (error) {
      // Fallo de red o del servidor: NO se pierde nada. Los elementos vuelven
      // a PENDIENTE con su contador de intentos incrementado y su próxima
      // hora de reintento calculada.
      await devolverAPendiente(idsEnEnvio, error);
      return { ...vacio, intentados: elementos.length, fallidosPorRed: elementos.length };
    }
  } finally {
    sincronizacionEnCurso = false;
  }
}

async function obtenerPendientes(): Promise<{
  registros: RegistroLocal[];
  enmiendas: EnmiendaLocal[];
}> {
  const ahora = Date.now();

  const registros = (
    await bdLocal.registros.where('estado').equals('PENDIENTE').sortBy('creadoEn')
  )
    .filter((r) => r.reintentarEn === null || r.reintentarEn <= ahora)
    .slice(0, TAMANO_LOTE);

  // Una corrección viaja después de su registro original. Si el original
  // sigue en la cola (por ejemplo, esperando su reintento) y no va en este
  // lote, la corrección espera: enviada antes, el servidor no encontraría el
  // registro y la rechazaría.
  const enLote = new Set(registros.map((r) => r.idCliente));
  const originalesEnCola = new Set(
    (await bdLocal.registros.where('estado').anyOf('PENDIENTE', 'ENVIANDO').toArray()).map(
      (r) => r.idCliente,
    ),
  );
  const cupoRestante = TAMANO_LOTE - registros.length;
  const enmiendas =
    cupoRestante > 0
      ? (await bdLocal.enmiendas.where('estado').equals('PENDIENTE').sortBy('creadoEn'))
          .filter((e) => e.reintentarEn === null || e.reintentarEn <= ahora)
          .filter(
            (e) =>
              !originalesEnCola.has(e.datos.idClienteOriginal) ||
              enLote.has(e.datos.idClienteOriginal),
          )
          .slice(0, cupoRestante)
      : [];

  return { registros, enmiendas };
}

async function marcarEnviando(ids: string[]): Promise<void> {
  await bdLocal.transaction('rw', [bdLocal.registros, bdLocal.enmiendas], async () => {
    await bdLocal.registros.where('idCliente').anyOf(ids).modify({ estado: 'ENVIANDO' });
    await bdLocal.enmiendas.where('idCliente').anyOf(ids).modify({ estado: 'ENVIANDO' });
  });
}

async function enviarLote(
  elementos: ElementoLote[],
  token: string,
): Promise<RespuestaSincronizacion> {
  const url = `${URL_API}/sincronizacion/lote`;

  const peticion = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      dispositivoId: await obtenerDispositivoId(),
      enviadoEn: new Date().toISOString(),
      elementos,
    }),
  });

  if (!peticion.ok) {
    throw new Error(`El servidor respondió ${String(peticion.status)}`);
  }

  // La respuesta se valida con el mismo esquema que usa el servidor: una
  // respuesta malformada no debe corromper el estado de la cola.
  return esquemaRespuestaSincronizacion.parse(await peticion.json());
}

async function aplicarRespuesta(
  respuesta: RespuestaSincronizacion,
  intentados: number,
): Promise<ResultadoSincronizacion> {
  const ahora = Date.now();

  await bdLocal.transaction('rw', [bdLocal.registros, bdLocal.enmiendas], async () => {
    for (const r of respuesta.resultados) {
      // ACEPTADO y DUPLICADO reciben el mismo tratamiento a propósito: en
      // ambos casos el servidor tiene el dato, que es lo único que importa.
      // Distinguirlos solo serviría para alarmar al usuario sin motivo.
      if (r.resultado === 'ACEPTADO' || r.resultado === 'DUPLICADO') {
        const actualizacion = {
          estado: 'SINCRONIZADO' as const,
          sincronizadoEn: ahora,
          mensajeError: null,
          reintentarEn: null,
          registroIdServidor: r.registroId ?? null,
        };
        await bdLocal.registros.update(r.idCliente, actualizacion);
        await bdLocal.enmiendas.update(r.idCliente, {
          estado: 'SINCRONIZADO',
          mensajeError: null,
          reintentarEn: null,
          sincronizadoEn: ahora,
        });
        continue;
      }

      // RECHAZADO exige intervención humana. El elemento permanece en la base
      // local con el motivo visible; nunca se elimina.
      const revision = {
        estado: 'REQUIERE_REVISION' as const,
        mensajeError: r.mensaje ?? 'El servidor rechazó este registro.',
        reintentarEn: null,
      };
      await bdLocal.registros.update(r.idCliente, revision);
      await bdLocal.enmiendas.update(r.idCliente, revision);
    }
  });

  return {
    intentados,
    aceptados: respuesta.aceptados,
    duplicados: respuesta.duplicados,
    rechazados: respuesta.rechazados,
    fallidosPorRed: 0,
  };
}

async function devolverAPendiente(ids: string[], error: unknown): Promise<void> {
  const mensaje =
    error instanceof Error ? error.message : 'No se pudo conectar con el servidor';

  await bdLocal.transaction('rw', [bdLocal.registros, bdLocal.enmiendas], async () => {
    const reprogramar = (elemento: { intentos: number }) => {
      const intentos = elemento.intentos + 1;
      // Agotados los intentos el elemento NO se descarta: queda a la espera
      // del siguiente evento de red o de la próxima apertura de la aplicación.
      const reintentarEn =
        intentos >= POLITICA_REINTENTO.intentosMaximos
          ? null
          : Date.now() + calcularEsperaMs(intentos);

      return { estado: 'PENDIENTE' as const, intentos, reintentarEn, mensajeError: mensaje };
    };

    // El callback de `modify` muta el objeto y no devuelve nada: Dexie
    // interpreta un valor devuelto como señal de control, de modo que el
    // cuerpo de bloque aquí no es estilo sino corrección.
    await bdLocal.registros
      .where('idCliente')
      .anyOf(ids)
      .modify((r) => {
        Object.assign(r, reprogramar(r));
      });

    await bdLocal.enmiendas
      .where('idCliente')
      .anyOf(ids)
      .modify((e) => {
        Object.assign(e, reprogramar(e));
      });
  });
}

/**
 * Registra los disparadores de sincronización.
 *
 * Background Sync del navegador se usaría como refuerzo oportunista, no como
 * mecanismo principal: su soporte es desigual y la garantía de que el registro
 * del apicultor llegue al servidor no puede depender de una API opcional.
 */
export function iniciarSincronizacionAutomatica(
  obtenerToken: () => Promise<string | null>,
): () => void {
  const ejecutar = () => void sincronizar(obtenerToken);

  const alRecuperarRed = () => ejecutar();
  const alVolverAlFrente = () => {
    if (document.visibilityState === 'visible') ejecutar();
  };

  window.addEventListener('online', alRecuperarRed);
  document.addEventListener('visibilitychange', alVolverAlFrente);
  const temporizador = window.setInterval(ejecutar, 5 * 60 * 1000);

  ejecutar();

  return () => {
    window.removeEventListener('online', alRecuperarRed);
    document.removeEventListener('visibilitychange', alVolverAlFrente);
    window.clearInterval(temporizador);
  };
}

export interface ResultadoEnvioManual {
  readonly enviados: number;
  readonly rechazados: number;
  /** No hubo conexión con el servidor; nada se perdió. */
  readonly fallo: boolean;
}

/**
 * «Enviar ahora»: adelanta los reintentos programados y vacía la cola lote a
 * lote hasta terminar o hasta que falle la red. Lo usan el indicador de envío
 * del encabezado y la pantalla «Envíos».
 */
export async function enviarAhora(
  obtenerToken: () => Promise<string | null>,
): Promise<ResultadoEnvioManual> {
  await bdLocal.transaction('rw', [bdLocal.registros, bdLocal.enmiendas], async () => {
    await bdLocal.registros
      .where('estado')
      .equals('PENDIENTE')
      .modify((r) => {
        r.reintentarEn = Date.now();
      });
    await bdLocal.enmiendas
      .where('estado')
      .equals('PENDIENTE')
      .modify((e) => {
        e.reintentarEn = Date.now();
      });
  });

  let enviados = 0;
  let rechazados = 0;
  let fallo = false;
  for (let vuelta = 0; vuelta < 20; vuelta += 1) {
    const r = await sincronizar(obtenerToken);
    enviados += r.aceptados + r.duplicados;
    rechazados += r.rechazados;
    if (r.fallidosPorRed > 0) fallo = true;
    if (r.intentados === 0 || r.fallidosPorRed > 0) break;
  }
  return { enviados, rechazados, fallo };
}

/** Lo que falta por enviar, por tipo, para el detalle del indicador. */
export interface ResumenCola {
  readonly inspecciones: number;
  readonly cosechas: number;
  readonly sanidad: number;
  readonly correcciones: number;
  readonly porEnviar: number;
  readonly revision: number;
}

export async function resumenCola(): Promise<ResumenCola> {
  const [registros, enmiendas] = await Promise.all([
    bdLocal.registros.where('estado').anyOf('PENDIENTE', 'ENVIANDO', 'REQUIERE_REVISION').toArray(),
    bdLocal.enmiendas.where('estado').anyOf('PENDIENTE', 'ENVIANDO', 'REQUIERE_REVISION').toArray(),
  ]);
  const pendientes = registros.filter((r) => r.estado !== 'REQUIERE_REVISION');
  const correcciones = enmiendas.filter((e) => e.estado !== 'REQUIERE_REVISION');
  return {
    inspecciones: pendientes.filter((r) => r.datos.tipo === 'DIAGNOSTICO').length,
    cosechas: pendientes.filter((r) => r.datos.tipo === 'COSECHA').length,
    sanidad: pendientes.filter((r) => r.datos.tipo === 'SANIDAD').length,
    correcciones: correcciones.length,
    porEnviar: pendientes.length + correcciones.length,
    revision:
      registros.length - pendientes.length + (enmiendas.length - correcciones.length),
  };
}
