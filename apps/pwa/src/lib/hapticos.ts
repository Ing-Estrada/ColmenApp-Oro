import { preferenciasActuales } from './preferencias';

/**
 * Vibración corta al confirmar. Con guantes de cuero el tacto no informa si el
 * toque entró: la vibración es el único canal de respuesta fiable (docs/13,
 * sección 3). Se apaga en «Cuenta › Ajustes» y no existe en todos los
 * navegadores; donde falta, no pasa nada.
 */
export const VIBRACION = {
  /** Elegir una opción o ajustar un conteo. */
  toque: 12,
  /** Guardar en el dispositivo: dos pulsos, distinguibles del toque. */
  guardado: [20, 60, 20],
} as const;

export function vibrar(patron: number | readonly number[] = VIBRACION.toque): void {
  if (!preferenciasActuales().vibracion) return;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(typeof patron === 'number' ? patron : [...patron]);
  } catch {
    // Algunos navegadores rechazan vibrar sin un gesto reciente: se ignora.
  }
}
