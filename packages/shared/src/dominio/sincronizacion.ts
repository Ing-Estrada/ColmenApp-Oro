import { z } from 'zod';
import { esquemaColmenaCampo } from './colmenas-campo.js';
import { esquemaEnmienda } from './enmiendas.js';
import { esquemaRegistroCampo } from './registros.js';

/**
 * Protocolo de sincronización offline-first (RNF-02).
 *
 * Contexto del cliente: el trabajo ocurre en campo, el sistema «debe funcionar
 * sin internet» y una pérdida de registro obliga a repetir el desplazamiento al
 * apiario. De ahí tres garantías del protocolo:
 *
 *  1. **La escritura local es la autoritativa en el momento de la captura.** El
 *     dispositivo confirma al apicultor antes de que exista red.
 *  2. **Idempotencia por `idCliente`.** El lote puede reenviarse tantas veces
 *     como sea necesario sin duplicar datos.
 *  3. **Sin resolución de conflictos por escritura.** Como los registros son
 *     inmutables y cada uno nace con un identificador único de dispositivo, dos
 *     clientes nunca compiten por la misma fila. El único conflicto posible es
 *     el reenvío, que la idempotencia absorbe.
 */

/**
 * Operaciones del lote. Una colmena marcada en campo viaja antes que los
 * registros que se hicieron sobre ella, y una corrección después de su
 * original: el cliente arma el lote en ese orden.
 */
export const esquemaElementoLote = z.discriminatedUnion('operacion', [
  z.object({ operacion: z.literal('CREAR_COLMENA'), datos: esquemaColmenaCampo }),
  z.object({ operacion: z.literal('CREAR_REGISTRO'), datos: esquemaRegistroCampo }),
  z.object({ operacion: z.literal('ENMENDAR_REGISTRO'), datos: esquemaEnmienda }),
]);

export type ElementoLote = z.infer<typeof esquemaElementoLote>;

/**
 * Un lote agrupa lo capturado durante una jornada de campo. El tope de 500
 * elementos acota el tamaño de la petición en conexiones rurales; la cola del
 * cliente fragmenta automáticamente lo que exceda ese tamaño.
 */
export const esquemaLoteSincronizacion = z.object({
  /** Identificador del dispositivo, para diagnóstico y para la auditoría. */
  dispositivoId: z.string().uuid(),
  enviadoEn: z.string().datetime({ offset: true }),
  elementos: z.array(esquemaElementoLote).min(1).max(500),
});

export type LoteSincronizacion = z.infer<typeof esquemaLoteSincronizacion>;

export const RESULTADOS_ELEMENTO = ['ACEPTADO', 'DUPLICADO', 'RECHAZADO'] as const;
export type ResultadoElemento = (typeof RESULTADOS_ELEMENTO)[number];

/**
 * Resultado por elemento. `DUPLICADO` no es un error: indica que el servidor ya
 * tenía ese `idCliente` y que el cliente puede retirarlo de la cola con la
 * misma tranquilidad que si lo hubiera creado.
 *
 * `RECHAZADO` sí exige intervención humana —por ejemplo, una colmena que ya no
 * existe— y el cliente mueve el elemento a una bandeja de revisión en lugar de
 * descartarlo en silencio.
 */
export const esquemaResultadoElemento = z.object({
  idCliente: z.string().uuid(),
  resultado: z.enum(RESULTADOS_ELEMENTO),
  registroId: z.string().uuid().optional(),
  mensaje: z.string().optional(),
});

export const esquemaRespuestaSincronizacion = z.object({
  recibidoEn: z.string().datetime({ offset: true }),
  aceptados: z.number().int().nonnegative(),
  duplicados: z.number().int().nonnegative(),
  rechazados: z.number().int().nonnegative(),
  resultados: z.array(esquemaResultadoElemento),
});

export type RespuestaSincronizacion = z.infer<typeof esquemaRespuestaSincronizacion>;

/**
 * Descarga incremental del catálogo que el dispositivo necesita para operar sin
 * red: apiarios, colmenas y tareas programadas. El cliente envía la marca
 * temporal de su última descarga y recibe solo lo cambiado.
 */
export const esquemaPeticionCatalogo = z.object({
  desde: z.string().datetime({ offset: true }).optional(),
});

/** Política de reintento: espera exponencial con dispersión aleatoria. */
export const POLITICA_REINTENTO = {
  intentosMaximos: 8,
  esperaInicialMs: 2_000,
  esperaMaximaMs: 300_000,
  factor: 2,
  dispersion: 0.3,
} as const;

export function calcularEsperaMs(intento: number): number {
  const { esperaInicialMs, esperaMaximaMs, factor, dispersion } = POLITICA_REINTENTO;
  const base = Math.min(esperaInicialMs * factor ** Math.max(0, intento - 1), esperaMaximaMs);
  const ruido = base * dispersion * (Math.random() * 2 - 1);
  return Math.max(esperaInicialMs, Math.round(base + ruido));
}
