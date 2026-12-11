import { type Sesion, esquemaSesion } from '@colmenapp/shared';
import { URL_API } from './entorno';

/**
 * Cliente HTTP de la API.
 *
 * - El token de acceso vive solo en memoria (docs/04, sección 7).
 * - El token de refresco está en una cookie `HttpOnly` que este código no ve;
 *   basta con `credentials: 'include'` en las rutas de autenticación.
 * - El refresco se serializa entre pestañas con Web Locks: el servidor rota el
 *   token en cada uso y dos pestañas refrescando a la vez se pisarían.
 */

export class ErrorApi extends Error {
  constructor(
    mensaje: string,
    readonly estado: number,
    readonly errores: Record<string, string[]> = {},
  ) {
    super(mensaje);
    this.name = 'ErrorApi';
  }
}

const SIN_CONEXION = 'No hay conexión con el servidor. Revise la señal e intente de nuevo.';

let acceso: { token: string; expiraEn: number } | null = null;
let refrescoEnCurso: Promise<Sesion | null> | null = null;
let alCaducar: (() => void) | null = null;

/** Registra qué hacer cuando el servidor declara la sesión terminada. */
export function alCaducarSesion(funcion: () => void): void {
  alCaducar = funcion;
}

export function olvidarTokenAcceso(): void {
  acceso = null;
}

function enLinea(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine;
}

async function errorDesde(respuesta: Response): Promise<ErrorApi> {
  if (respuesta.status === 429) {
    return new ErrorApi('Demasiados intentos seguidos. Espere un minuto y vuelva a intentar.', 429);
  }
  // Los errores internos traen el texto genérico de NestJS, en inglés y sin
  // nada que el usuario pueda hacer: se reemplaza por un mensaje en español.
  if (respuesta.status >= 500) {
    return new ErrorApi(
      'El servidor tuvo un problema y no completó la operación. Intente de nuevo; si se repite, ' +
        'avise al responsable técnico.',
      respuesta.status,
    );
  }

  let cuerpo: unknown = null;
  try {
    cuerpo = await respuesta.json();
  } catch {
    // Respuesta sin JSON: se usa el mensaje genérico.
  }

  if (cuerpo && typeof cuerpo === 'object') {
    const c = cuerpo as { message?: unknown; mensaje?: unknown; errores?: unknown };
    const errores =
      c.errores && typeof c.errores === 'object' ? (c.errores as Record<string, string[]>) : {};
    const mensaje =
      typeof c.mensaje === 'string'
        ? c.mensaje
        : typeof c.message === 'string'
          ? c.message
          : Array.isArray(c.message)
            ? c.message.join(' ')
            : null;
    if (mensaje) return new ErrorApi(mensaje, respuesta.status, errores);
  }

  return new ErrorApi(
    `El servidor no pudo atender la solicitud (código ${String(respuesta.status)}).`,
    respuesta.status,
  );
}

function recordarSesion(sesion: Sesion): Sesion {
  acceso = { token: sesion.tokenAcceso, expiraEn: sesion.expiraEn };
  return sesion;
}

export async function iniciarSesionApi(usuario: string, contrasena: string): Promise<Sesion> {
  let respuesta: Response;
  try {
    respuesta = await fetch(`${URL_API}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ usuario, contrasena }),
    });
  } catch {
    throw new ErrorApi(SIN_CONEXION, 0);
  }
  if (!respuesta.ok) throw await errorDesde(respuesta);
  return recordarSesion(esquemaSesion.parse(await respuesta.json()));
}

export async function cerrarSesionApi(): Promise<void> {
  acceso = null;
  try {
    await fetch(`${URL_API}/auth/cerrar-sesion`, { method: 'POST', credentials: 'include' });
  } catch {
    // Sin red: la cookie caducará sola y el servidor la rechazará al rotar.
  }
}

/**
 * Pausa antes de reintentar un refresco rechazado. Debe quedar holgadamente
 * dentro del margen en que el servidor trata un token recién rotado como
 * carrera y no como robo (MARGEN_CARRERA_MS, 10 s, en la API).
 */
const PAUSA_REINTENTO_REFRESCO_MS = 1_000;

async function pedirRefresco(): Promise<Sesion | null> {
  for (let intento = 1; ; intento++) {
    let respuesta: Response;
    try {
      respuesta = await fetch(`${URL_API}/auth/refresco`, {
        method: 'POST',
        credentials: 'include',
        // Si la página se recarga o se cierra con el refresco en vuelo, el
        // servidor ya rotó el token: sin `keepalive` el navegador descarta la
        // respuesta, la cookie nueva se pierde y la carga siguiente presenta
        // el token viejo. Con `keepalive` la petición termina y la cookie se
        // guarda aunque la página ya no exista.
        keepalive: true,
      });
    } catch {
      return null; // Sin red: la sesión local sigue vigente.
    }

    if (respuesta.status === 401 && intento === 1) {
      // Puede ser esa carrera: otra carga de la página rotó el token hace un
      // instante y su cookie todavía no llega. Dentro del margen, el servidor
      // rechaza sin castigar; un solo reintento la resuelve.
      await new Promise((resolver) => setTimeout(resolver, PAUSA_REINTENTO_REFRESCO_MS));
      continue;
    }
    if (respuesta.status === 401) {
      acceso = null;
      alCaducar?.();
      return null;
    }
    if (!respuesta.ok) return null;
    return recordarSesion(esquemaSesion.parse(await respuesta.json()));
  }
}

/**
 * Obtiene un token de acceso nuevo. Devuelve `null` sin red o si la sesión
 * terminó; en el segundo caso, además, avisa con `alCaducarSesion`.
 */
export function refrescarSesion(): Promise<Sesion | null> {
  refrescoEnCurso ??= (async () => {
    try {
      // Web Locks solo existe en contextos seguros (HTTPS o localhost).
      const cerrojos =
        typeof navigator !== 'undefined'
          ? (navigator.locks as LockManager | null | undefined)
          : null;
      if (cerrojos) {
        return await cerrojos.request('colmenapp-refresco', pedirRefresco);
      }
      return await pedirRefresco();
    } finally {
      refrescoEnCurso = null;
    }
  })();
  return refrescoEnCurso;
}

export async function obtenerTokenAcceso(): Promise<string | null> {
  if (acceso && acceso.expiraEn - 30_000 > Date.now()) return acceso.token;
  if (!enLinea()) return null;
  const sesion = await refrescarSesion();
  return sesion?.tokenAcceso ?? null;
}

/** Petición autenticada. Lanza `ErrorApi` con un mensaje listo para mostrar. */
export async function apiFetch(ruta: string, init: RequestInit = {}): Promise<Response> {
  if (!enLinea()) throw new ErrorApi(SIN_CONEXION, 0);

  const token = await obtenerTokenAcceso();
  if (!token) throw new ErrorApi('Su sesión terminó. Ingrese de nuevo.', 401);

  const hacer = async (t: string) => {
    try {
      return await fetch(`${URL_API}${ruta}`, {
        ...init,
        headers: {
          ...(init.body ? { 'Content-Type': 'application/json' } : {}),
          ...init.headers,
          Authorization: `Bearer ${t}`,
        },
      });
    } catch {
      throw new ErrorApi(SIN_CONEXION, 0);
    }
  };

  let respuesta = await hacer(token);
  if (respuesta.status === 401) {
    const sesion = await refrescarSesion();
    if (!sesion) throw new ErrorApi('Su sesión terminó. Ingrese de nuevo.', 401);
    respuesta = await hacer(sesion.tokenAcceso);
  }
  if (!respuesta.ok) throw await errorDesde(respuesta);
  return respuesta;
}

export async function apiJson<T>(ruta: string, init: RequestInit = {}): Promise<T> {
  const respuesta = await apiFetch(ruta, init);
  return (await respuesta.json()) as T;
}

/** Arma una cadena de consulta omitiendo los valores vacíos. */
export function consulta(parametros: Record<string, string | number | undefined | null>): string {
  const p = new URLSearchParams();
  for (const [clave, valor] of Object.entries(parametros)) {
    if (valor !== undefined && valor !== null && valor !== '') p.set(clave, String(valor));
  }
  const texto = p.toString();
  return texto ? `?${texto}` : '';
}

/**
 * Cambia la contraseña propia. El servidor cierra las demás sesiones y abre
 * una nueva para este dispositivo: el token de acceso y la cookie de refresco
 * se reemplazan aquí mismo, sin pedir ingresar de nuevo.
 */
export async function cambiarContrasenaApi(
  contrasenaActual: string,
  contrasenaNueva: string,
): Promise<Sesion> {
  if (!enLinea()) throw new ErrorApi(SIN_CONEXION, 0);

  const enviar = async (token: string) => {
    try {
      return await fetch(`${URL_API}/auth/cambiar-contrasena`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ contrasenaActual, contrasenaNueva }),
      });
    } catch {
      throw new ErrorApi(SIN_CONEXION, 0);
    }
  };

  const token = await obtenerTokenAcceso();
  if (!token) throw new ErrorApi('Su sesión terminó. Ingrese de nuevo.', 401);
  let respuesta = await enviar(token);
  if (respuesta.status === 401) {
    const sesion = await refrescarSesion();
    if (!sesion) throw new ErrorApi('Su sesión terminó. Ingrese de nuevo.', 401);
    respuesta = await enviar(sesion.tokenAcceso);
  }
  if (!respuesta.ok) throw await errorDesde(respuesta);
  return recordarSesion(esquemaSesion.parse(await respuesta.json()));
}

/** Descarga un archivo de la API con el nombre que propone el servidor. */
export async function descargarArchivo(ruta: string, nombrePorDefecto: string): Promise<void> {
  const respuesta = await apiFetch(ruta);
  const nombre =
    /filename="([^"]+)"/.exec(respuesta.headers.get('content-disposition') ?? '')?.[1] ??
    nombrePorDefecto;
  const url = URL.createObjectURL(await respuesta.blob());
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Primer mensaje de error por campo, para mostrarlo junto a cada casilla. */
export function erroresPorCampo(error: unknown): Record<string, string> {
  if (!(error instanceof ErrorApi)) return {};
  return Object.fromEntries(
    Object.entries(error.errores)
      .filter(([, mensajes]) => mensajes.length > 0)
      .map(([campo, mensajes]) => [campo, mensajes[0] ?? '']),
  );
}
