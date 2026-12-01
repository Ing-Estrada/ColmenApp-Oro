import { z } from 'zod';

/**
 * Coordenadas en EPSG:4326 (WGS-84), tal como lo especificó el cliente en la
 * tabla 7 del formulario de levantamiento.
 *
 * Se almacenan como dos columnas de punto flotante de doble precisión en lugar
 * de un tipo geográfico de PostGIS: el sistema no realiza consultas espaciales
 * (intersecciones, distancias, polígonos), solo registra y muestra el punto de
 * la colmena. Introducir PostGIS añadiría una extensión a mantener sin
 * beneficio actual. La decisión queda registrada en ADR-0004 y es reversible:
 * una columna generada `geography(Point, 4326)` puede derivarse después.
 */

/** Límites aproximados del territorio continental e insular colombiano. */
const COLOMBIA = {
  latitudMinima: -4.3,
  latitudMaxima: 13.4,
  longitudMinima: -81.8,
  longitudMaxima: -66.8,
} as const;

export const esquemaCoordenadas = z.object({
  latitud: z
    .number()
    .min(-90, 'La latitud debe estar entre -90 y 90')
    .max(90, 'La latitud debe estar entre -90 y 90'),
  longitud: z
    .number()
    .min(-180, 'La longitud debe estar entre -180 y 180')
    .max(180, 'La longitud debe estar entre -180 y 180'),
  /** Precisión reportada por el GPS del dispositivo, en metros. */
  precisionMetros: z.number().positive().max(10_000).optional(),
  /** Altitud en metros sobre el nivel del mar; relevante para miel de alta montaña. */
  altitudMetros: z.number().min(-500).max(6_000).optional(),
});

export type Coordenadas = z.infer<typeof esquemaCoordenadas>;

/**
 * Advierte —sin rechazar— cuando un punto cae fuera de Colombia.
 * No se bloquea el registro: un GPS con mala señal puede devolver un punto
 * erróneo y perder el registro de campo es peor que almacenarlo con una
 * marca de sospecha (RNF-02, tolerancia a fallos en campo).
 */
export function coordenadaEsVerosimil(c: Pick<Coordenadas, 'latitud' | 'longitud'>): boolean {
  return (
    c.latitud >= COLOMBIA.latitudMinima &&
    c.latitud <= COLOMBIA.latitudMaxima &&
    c.longitud >= COLOMBIA.longitudMinima &&
    c.longitud <= COLOMBIA.longitudMaxima
  );
}

/** Formato legible para informes: grados decimales con seis cifras (~0,11 m). */
export function formatearCoordenadas(c: Pick<Coordenadas, 'latitud' | 'longitud'>): string {
  return `${c.latitud.toFixed(6)}, ${c.longitud.toFixed(6)}`;
}

/**
 * Distancia entre dos puntos por la fórmula del semiverseno (haversine).
 * Se usa para detectar que una visita se registró lejos del apiario esperado,
 * señal habitual de confusión de colmena en campo.
 */
export function distanciaMetros(
  a: Pick<Coordenadas, 'latitud' | 'longitud'>,
  b: Pick<Coordenadas, 'latitud' | 'longitud'>,
): number {
  const RADIO_TIERRA_M = 6_371_008.8;
  const aRadianes = (g: number) => (g * Math.PI) / 180;

  const dLat = aRadianes(b.latitud - a.latitud);
  const dLon = aRadianes(b.longitud - a.longitud);
  const lat1 = aRadianes(a.latitud);
  const lat2 = aRadianes(b.latitud);

  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;

  return 2 * RADIO_TIERRA_M * Math.asin(Math.sqrt(h));
}
