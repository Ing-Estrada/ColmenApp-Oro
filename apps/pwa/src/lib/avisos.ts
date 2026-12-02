/**
 * Avisos temporales («Borrador descartado · Deshacer»). Viven fuera de React
 * para sobrevivir a un cambio de pantalla: el aviso de que una inspección
 * quedó como borrador se lanza al salir de ella y se muestra en la pantalla
 * a la que se llega.
 */

export interface AccionAviso {
  readonly etiqueta: string;
  readonly alActivar: () => void;
}

export interface AvisoTemporal {
  readonly id: number;
  readonly mensaje: string;
  readonly accion?: AccionAviso;
  /** Milisegundos visibles; «Deshacer» dura 5 s (especificación §2). */
  readonly duracion: number;
}

let actual: AvisoTemporal | null = null;
let siguienteId = 1;
const suscriptores = new Set<() => void>();

function avisar(): void {
  for (const s of suscriptores) s();
}

export function mostrarAviso(
  mensaje: string,
  opciones: { accion?: AccionAviso; duracion?: number } = {},
): void {
  actual = {
    id: siguienteId++,
    mensaje,
    ...(opciones.accion ? { accion: opciones.accion } : {}),
    duracion: opciones.duracion ?? 5_000,
  };
  avisar();
}

export function cerrarAviso(id?: number): void {
  if (id !== undefined && actual?.id !== id) return;
  actual = null;
  avisar();
}

export function avisoActual(): AvisoTemporal | null {
  return actual;
}

export function suscribirAvisos(alCambiar: () => void): () => void {
  suscriptores.add(alCambiar);
  return () => suscriptores.delete(alCambiar);
}
