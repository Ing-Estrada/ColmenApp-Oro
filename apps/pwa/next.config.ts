import { randomUUID } from 'node:crypto';
import path from 'node:path';
import withSerwistInit from '@serwist/next';
import type { NextConfig } from 'next';

const esDesarrollo = process.env.NODE_ENV !== 'production';

/**
 * Pantallas de campo que se precargan para abrir sin red desde la segunda
 * apertura (RNF-17). Las que reciben parámetros (`/colmena?id=…`) se sirven
 * desde la misma entrada: el service worker ignora la cadena de consulta.
 */
const RUTAS_DE_CAMPO = [
  '/',
  '/ingreso',
  '/apiario',
  '/colmena',
  '/registro/diagnostico',
  '/registro/cosecha',
  '/registro/sanidad',
  '/sincronizacion',
  '/tareas',
];
const revision = randomUUID();

const conSerwist = withSerwistInit({
  swSrc: 'src/app/sw.ts',
  swDest: 'public/sw.js',
  // En desarrollo el service worker estorba la recarga en caliente.
  disable: esDesarrollo,
  cacheOnNavigation: true,
  // Recargar al volver la señal borraría un formulario a medio llenar.
  reloadOnOnline: false,
  additionalPrecacheEntries: RUTAS_DE_CAMPO.map((url) => ({ url, revision })),
});

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // La salida standalone es para la imagen Docker, que se compila en Linux.
  // En Windows exige crear enlaces simbólicos (modo desarrollador o
  // administrador) y la compilación local no la necesita.
  ...(process.platform === 'win32' ? {} : { output: 'standalone' as const }),
  // Raíz del monorepo: la salida standalone debe incluir packages/shared.
  outputFileTracingRoot: path.join(__dirname, '../../'),

  typescript: { ignoreBuildErrors: false },
  eslint: { ignoreDuringBuilds: false },

  // La PWA no carga recursos de terceros: todo se sirve desde el propio
  // origen y la API. Eso permite una política de contenido restrictiva.
  async headers() {
    // Solo el origen: en CSP una ruta sin «/» final coincide únicamente con
    // esa URL exacta, y bloquearía /api/v1/auth/login y todas las demás.
    const urlApi = process.env['NEXT_PUBLIC_API_URL'];
    const api = urlApi ? new URL(urlApi).origin : '';
    // La recarga en caliente de Next.js usa eval; solo se permite en desarrollo.
    const scripts = esDesarrollo
      ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'"
      : "script-src 'self' 'unsafe-inline'";
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'geolocation=(self), microphone=(self)' },
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              scripts,
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: blob:",
              "font-src 'self'",
              `connect-src 'self' ${api}`.trim(),
              "worker-src 'self'",
              "manifest-src 'self'",
              "frame-ancestors 'none'",
              "base-uri 'self'",
              "form-action 'self'",
            ].join('; '),
          },
        ],
      },
    ];
  },
};

export default conSerwist(config);
