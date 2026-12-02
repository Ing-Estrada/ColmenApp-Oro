/// <reference lib="webworker" />
import { defaultCache } from '@serwist/next/worker';
import { NetworkOnly, type PrecacheEntry, Serwist, type SerwistGlobalConfig } from 'serwist';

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

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST ?? [],
  precacheOptions: {
    cleanupOutdatedCaches: true,
    // `/colmena?id=…` se sirve con la página precargada `/colmena`.
    ignoreURLParametersMatching: [/.*/],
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
