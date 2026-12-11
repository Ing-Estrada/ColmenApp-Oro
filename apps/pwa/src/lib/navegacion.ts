import { animacionPermitida } from './preferencias';

/**
 * Orientación y continuidad entre pantallas de campo (docs/12).
 *
 * La jerarquía es Apiarios › Apiario › Colmena › Registro. Avanzar en ella
 * entra desde la derecha y retroceder desde la izquierda; los pasos de la
 * inspección siguen la misma regla. La dirección se anota justo antes de
 * navegar y la consume la pantalla que llega, una sola vez.
 */

export type Direccion = 'adelante' | 'atras' | 'lateral';

/** Nivel de cada ruta en la jerarquía. Las secciones raíz están en 0. */
export function profundidad(ruta: string): number {
  const camino = ruta.split('?')[0] ?? '/';
  if (camino.startsWith('/registro/')) return 3;
  if (camino.startsWith('/colmena')) return 2;
  if (camino.startsWith('/apiario')) return 1;
  return 0;
}

export function direccionEntre(desde: string, hacia: string): Direccion {
  const a = profundidad(desde);
  const b = profundidad(hacia);
  if (b > a) return 'adelante';
  if (b < a) return 'atras';
  return 'lateral';
}

let direccionPendiente: Direccion | null = null;
let limpiezaProgramada = false;
let transicionCompartida = false;

export function anotarDireccion(direccion: Direccion): void {
  direccionPendiente = direccion;
}

/**
 * La consume la pantalla que llega. Se borra al terminar la tarea actual y no
 * al leerla, para que dos lecturas del mismo montaje (React en modo estricto
 * monta dos veces en desarrollo) vean la misma dirección.
 */
export function tomarDireccion(): Direccion {
  const d = direccionPendiente ?? 'lateral';
  if (direccionPendiente !== null && !limpiezaProgramada) {
    limpiezaProgramada = true;
    setTimeout(() => {
      direccionPendiente = null;
      limpiezaProgramada = false;
    }, 0);
  }
  return d;
}

/** Durante una transición de elemento compartido no se anima además el contenido. */
export function hayTransicionCompartida(): boolean {
  return transicionCompartida;
}

export function claseDeEntrada(direccion: Direccion): string {
  if (!animacionPermitida() || transicionCompartida) return '';
  if (direccion === 'adelante') return 'entra-adelante';
  if (direccion === 'atras') return 'entra-atras';
  return 'entra-lateral';
}

// ─── Elemento compartido (API View Transitions) ──────────────────────────────

let alMontar: (() => void) | null = null;

/** La pantalla de destino avisa cuando su elemento compartido ya está en el DOM. */
export function avisarMontaje(): void {
  alMontar?.();
  alMontar = null;
}

type DocumentoConTransiciones = Document & {
  startViewTransition?: (actualizar: () => Promise<void>) => { finished: Promise<void> };
};

/**
 * Navega animando el código de la colmena desde la tarjeta hasta la franja de
 * identidad del detalle. Mejora progresiva: sin la API, sin red o con
 * movimiento reducido, navega sin más. Nunca bloquea: si el destino tarda más
 * de 300 ms en montar, la transición termina con lo que haya.
 */
export function navegarConElementoCompartido(
  navegar: () => void,
  origen: HTMLElement | null,
): void {
  const doc = document as DocumentoConTransiciones;
  if (!doc.startViewTransition || !origen || !animacionPermitida() || !navigator.onLine) {
    navegar();
    return;
  }
  origen.style.setProperty('view-transition-name', 'colmena-codigo');
  transicionCompartida = true;
  const transicion = doc.startViewTransition(
    () =>
      new Promise<void>((resolver) => {
        const limite = window.setTimeout(resolver, 300);
        alMontar = () => {
          window.clearTimeout(limite);
          resolver();
        };
        origen.style.removeProperty('view-transition-name');
        navegar();
      }),
  );
  void transicion.finished.finally(() => {
    transicionCompartida = false;
  });
}

// ─── Restauración del desplazamiento ─────────────────────────────────────────

const CLAVE_DESPLAZAMIENTO = 'colmenapp:desplazamiento';

function claveActual(): string {
  return `${location.pathname}${location.search}`;
}

function leerMapa(): Record<string, number> {
  try {
    return JSON.parse(sessionStorage.getItem(CLAVE_DESPLAZAMIENTO) ?? '{}') as Record<
      string,
      number
    >;
  } catch {
    return {};
  }
}

/** Se llama al salir de una pantalla por una miga, la navegación o un enlace. */
export function guardarDesplazamiento(): void {
  try {
    const mapa = leerMapa();
    mapa[claveActual()] = window.scrollY;
    sessionStorage.setItem(CLAVE_DESPLAZAMIENTO, JSON.stringify(mapa));
  } catch {
    // Sin almacenamiento de sesión: se vuelve al principio de la pantalla.
  }
}

export function desplazamientoGuardado(): number {
  return leerMapa()[claveActual()] ?? 0;
}
