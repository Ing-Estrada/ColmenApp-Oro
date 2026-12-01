import { z } from 'zod';

/**
 * Configuración validada al arrancar.
 *
 * El proceso termina si falta una variable o si un secreto conserva su valor
 * de ejemplo. Arrancar con una configuración incompleta produce fallos
 * difusos en tiempo de ejecución; fallar aquí los convierte en un error
 * explícito en el arranque, cuando alguien está mirando.
 */
const esquemaEntorno = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().int().positive().default(3001),
  API_GLOBAL_PREFIX: z.string().default('api/v1'),
  DATABASE_URL: z.string().url(),
  CORS_ALLOWED_ORIGINS: z.string().default('http://localhost:3000'),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_ACCESS_TTL: z.string().default('15m'),
  JWT_REFRESH_SECRET: z.string().min(32),
  JWT_REFRESH_TTL: z.string().default('7d'),
  THROTTLE_TTL_SECONDS: z.coerce.number().int().positive().default(60),
  THROTTLE_LIMIT: z.coerce.number().int().positive().default(100),
  THROTTLE_AUTH_LIMIT: z.coerce.number().int().positive().default(5),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
});

/** Token de inyección de la configuración validada. */
export const CONFIGURACION = Symbol('CONFIGURACION');

/**
 * Convierte una duración legible («15m», «7d», «3600s», «12h») a milisegundos.
 * Es el mismo formato de las variables JWT_*_TTL del `.env`.
 */
export function duracionAMs(duracion: string): number {
  const coincidencia = /^(\d+)\s*([smhd])$/.exec(duracion.trim());
  if (!coincidencia) {
    throw new Error(`Duración inválida: «${duracion}». Use, por ejemplo, 15m, 12h o 7d.`);
  }
  const unidades = { s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000 } as const;
  return Number(coincidencia[1]) * unidades[coincidencia[2] as keyof typeof unidades];
}

export interface Configuracion {
  readonly esProduccion: boolean;
  readonly puerto: number;
  readonly prefijoGlobal: string;
  readonly corsOrigenesPermitidos: string[];
  readonly jwt: {
    readonly secretoAcceso: string;
    readonly vidaAcceso: string;
    readonly secretoRefresco: string;
    readonly vidaRefresco: string;
  };
  readonly limite: {
    readonly ventanaSegundos: number;
    readonly general: number;
    readonly autenticacion: number;
  };
  readonly nivelRegistro: string;
}

export function cargarConfiguracion(): Configuracion {
  const resultado = esquemaEntorno.safeParse(process.env);

  if (!resultado.success) {
    const faltantes = resultado.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(
      `Configuración de entorno inválida. Revise su archivo .env:\n${faltantes}`,
    );
  }

  const env = resultado.data;
  const esProduccion = env.NODE_ENV === 'production';

  // Un secreto de ejemplo en producción equivale a no tener secreto.
  if (esProduccion) {
    const sospechosos = [env.JWT_ACCESS_SECRET, env.JWT_REFRESH_SECRET].filter((s) =>
      /reemplace|cambiar|ejemplo|secreto_solo_para/i.test(s),
    );
    if (sospechosos.length > 0) {
      throw new Error(
        'Hay secretos con valor de ejemplo en producción. ' +
          'Genere valores nuevos con: openssl rand -base64 48',
      );
    }
    if (env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET) {
      throw new Error(
        'JWT_ACCESS_SECRET y JWT_REFRESH_SECRET deben ser distintos: ' +
          'de lo contrario un token de acceso filtrado sirve como token de refresco.',
      );
    }
    if (env.CORS_ALLOWED_ORIGINS.includes('*')) {
      throw new Error('CORS_ALLOWED_ORIGINS no admite comodines en producción.');
    }
  }

  return {
    esProduccion,
    puerto: env.API_PORT,
    prefijoGlobal: env.API_GLOBAL_PREFIX,
    corsOrigenesPermitidos: env.CORS_ALLOWED_ORIGINS.split(',').map((o) => o.trim()),
    jwt: {
      secretoAcceso: env.JWT_ACCESS_SECRET,
      vidaAcceso: env.JWT_ACCESS_TTL,
      secretoRefresco: env.JWT_REFRESH_SECRET,
      vidaRefresco: env.JWT_REFRESH_TTL,
    },
    limite: {
      ventanaSegundos: env.THROTTLE_TTL_SECONDS,
      general: env.THROTTLE_LIMIT,
      autenticacion: env.THROTTLE_AUTH_LIMIT,
    },
    nivelRegistro: env.LOG_LEVEL,
  };
}
