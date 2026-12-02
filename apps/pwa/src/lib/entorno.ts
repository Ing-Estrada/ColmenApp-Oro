/** Configuración pública, resuelta en tiempo de compilación por Next.js. */

/**
 * Por omisión, la API en el mismo origen: el servidor de la PWA reenvía
 * /api/v1 a la API (next.config.ts). Una URL absoluta la llama directo, con CORS.
 */
export const URL_API = process.env.NEXT_PUBLIC_API_URL || '/api/v1';

export const NOMBRE_APP = process.env.NEXT_PUBLIC_APP_NAME ?? 'ColmenApp Oro';

/** Precisión del GPS (m) a partir de la cual se advierte al apicultor. */
export const UMBRAL_PRECISION_GPS_M = Number(
  process.env.NEXT_PUBLIC_GPS_ACCURACY_THRESHOLD_M ?? '30',
);
