/** Configuración pública, resuelta en tiempo de compilación por Next.js. */

export const URL_API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api/v1';

export const NOMBRE_APP = process.env.NEXT_PUBLIC_APP_NAME ?? 'ColmenApp Oro';

/** Precisión del GPS (m) a partir de la cual se advierte al apicultor. */
export const UMBRAL_PRECISION_GPS_M = Number(
  process.env.NEXT_PUBLIC_GPS_ACCURACY_THRESHOLD_M ?? '30',
);
