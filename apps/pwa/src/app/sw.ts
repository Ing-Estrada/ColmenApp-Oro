/// <reference lib="webworker" />
import { defaultCache } from '@serwist/next/worker';
import {
  NetworkOnly,
  type PrecacheEntry,
  Serwist,
  type SerwistGlobalConfig,
  type SerwistPlugin,
} from 'serwist';

/**
 * Service worker de la PWA (RNF-17, RNF-21).
 *
 * Precarga las pantallas de campo para que la aplicación abra sin red. Los
 * registros NO pasan por aquí: viven en IndexedDB y los envía la cola de
 * sincronización, que tiene sus propias garantías (docs/05).
 */

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const manifiesto = self.__SW_MANIFEST ?? [];

/**
 * Pantallas de campo precargadas (RUTAS_DE_CAMPO en next.config.ts): las
 * entradas del manifiesto que no son archivos. Comparten la revisión de la
 * compilación, que versiona también su contenido de navegación.
 */
const pantallas = manifiesto.flatMap((entrada) => {
  const { url, revision } =
    typeof entrada === 'string' ? { url: entrada, revision: null } : entrada;
  const esPantalla =
    url.startsWith('/') && !url.startsWith('/_next/') && !/\.[a-z0-9]+$/i.test(url);
  return esPantalla ? [{ url, revision: revision ?? null }] : [];
});
const RUTAS_DE_PANTALLA = new Set(pantallas.map((p) => p.url));
const PREFIJO_RSC = 'colmenapp-rsc-';
const CACHE_RSC = `${PREFIJO_RSC}${pantallas[0]?.revision ?? 'sin-revision'}`;

/**
 * Navegación sin red entre pantallas de campo (especificación de interfaz §1
 * y §6; docs/11, UX-22).
 *
 * Al cambiar de pantalla, Next.js no pide el HTML sino su contenido de
 * navegación (cabecera `RSC: 1`). El HTML precargado se guardó con
 * `Vary: rsc`, así que esa petición no lo encuentra: con red se iba al
 * servidor y sin red fallaba, y Next.js recargaba la página entera. Cada
 * cambio de pantalla en el campo era una recarga completa: sin transiciones,
 * con parpadeo y perdiendo lo que vive en memoria (el aviso «… guardada como
 * borrador · Continuar», la dirección de la transición).
 *
 * Las pantallas son estáticas: su contenido de navegación es el mismo para
 * cualquier `?id=…` y cualquier estado del enrutador (comprobado comparando
 * las respuestas del servidor). Se precarga una vez por pantalla al instalar
 * y se sirve desde aquí, como el HTML: los dos son de la misma compilación.
 * Si no está (falló la precarga), la petición sigue a la red como antes.
 */
async function precargarNavegacion(): Promise<void> {
  const cache = await caches.open(CACHE_RSC);
  const resultados = await Promise.allSettled(
    pantallas.map(async ({ url }) => {
      const respuesta = await fetch(url, { headers: { RSC: '1' }, cache: 'no-store' });
      const tipo = respuesta.headers.get('content-type') ?? '';
      if (!respuesta.ok || !tipo.startsWith('text/x-component')) {
        throw new Error(`${url}: ${String(respuesta.status)} ${tipo}`);
      }
      await cache.put(url, respuesta);
    }),
  );
  const fallidas = resultados.filter((r) => r.status === 'rejected');
  // No se detiene la instalación: sin esto, cambiar de pantalla sin red
  // recarga la página, pero la aplicación sigue funcionando.
  if (fallidas.length > 0) {
    console.warn(
      `Contenido de navegación sin precargar en ${String(fallidas.length)} pantallas`,
      fallidas,
    );
  }
}

const navegacionPrecargada: SerwistPlugin = {
  cachedResponseWillBeUsed: async ({ request, cachedResponse }) => {
    if (cachedResponse || request.headers.get('RSC') !== '1') return cachedResponse;
    const { pathname } = new URL(request.url);
    if (!RUTAS_DE_PANTALLA.has(pathname)) return cachedResponse;
    const cache = await caches.open(CACHE_RSC);
    return (
      (await cache.match(pathname, { ignoreSearch: true, ignoreVary: true })) ?? cachedResponse
    );
  },
};

self.addEventListener('install', (evento) => {
  evento.waitUntil(precargarNavegacion());
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((nombres) =>
        Promise.all(
          nombres
            .filter((n) => n.startsWith(PREFIJO_RSC) && n !== CACHE_RSC)
            .map((n) => caches.delete(n)),
        ),
      ),
  );
});

const serwist = new Serwist({
  precacheEntries: manifiesto,
  precacheOptions: {
    cleanupOutdatedCaches: true,
    // `/colmena?id=…` se sirve con la página precargada `/colmena`.
    ignoreURLParametersMatching: [/.*/],
    plugins: [navegacionPrecargada],
  },
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    // Las respuestas de la API nunca se guardan en caché: llevan datos de
    // sesión, y un catálogo o un listado viejo servido en silencio confundiría
    // más que un aviso de «sin conexión».
    { matcher: ({ url }) => url.pathname.includes('/api/'), handler: new NetworkOnly() },
    ...defaultCache,
  ],
});

serwist.addEventListeners();
