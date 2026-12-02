/**
 * Preferencias del dispositivo: tema, movimiento y vibración.
 *
 * Son de cada teléfono, no de la cuenta: el mismo apicultor puede querer alto
 * contraste en el celular de campo y tema oscuro en el computador de la casa.
 * Se aplican antes del primer pintado con el guion de `app/layout.tsx`, que
 * repite esta misma lógica en pocas líneas.
 */

export type Tema = 'claro' | 'alto-contraste' | 'oscuro';
export type Movimiento = 'automatico' | 'reducido';

export interface Preferencias {
  readonly tema: Tema;
  readonly movimiento: Movimiento;
  readonly vibracion: boolean;
}

export const CLAVE_PREFERENCIAS = 'colmenapp:preferencias';
/** Clave anterior del conmutador de contraste; se migra al leer. */
const CLAVE_CONTRASTE_ANTERIOR = 'colmenapp:contraste';
/** El teléfono no sostuvo la animación en una sesión anterior. */
export const CLAVE_EQUIPO_LENTO = 'colmenapp:equipo-lento';

export const PREFERENCIAS_INICIALES: Preferencias = {
  tema: 'claro',
  movimiento: 'automatico',
  vibracion: true,
};

const TEMAS: readonly Tema[] = ['claro', 'alto-contraste', 'oscuro'];

/** Color de la barra del sistema en cada tema (igual a la franja superior). */
const COLOR_BARRA: Record<Tema, string> = {
  claro: '#5C4118',
  'alto-contraste': '#1C1A14',
  oscuro: '#0D0B08',
};

let actuales: Preferencias = PREFERENCIAS_INICIALES;
const suscriptores = new Set<() => void>();

function almacen(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** Lee las preferencias guardadas; tolera datos viejos o corruptos. */
export function leerPreferencias(): Preferencias {
  const a = almacen();
  if (!a) return PREFERENCIAS_INICIALES;
  let guardadas: Partial<Preferencias> = {};
  try {
    guardadas = JSON.parse(a.getItem(CLAVE_PREFERENCIAS) ?? '{}') as Partial<Preferencias>;
  } catch {
    guardadas = {};
  }
  const temaAnterior = a.getItem(CLAVE_CONTRASTE_ANTERIOR) === 'alto' ? 'alto-contraste' : null;
  const tema = TEMAS.includes(guardadas.tema as Tema)
    ? (guardadas.tema as Tema)
    : (temaAnterior ?? 'claro');
  return {
    tema,
    movimiento: guardadas.movimiento === 'reducido' ? 'reducido' : 'automatico',
    vibracion: guardadas.vibracion !== false,
  };
}

/** Teléfono modesto: poca memoria o pocos núcleos, o ya mostró tirones. */
export function equipoModesto(): boolean {
  if (typeof navigator === 'undefined') return false;
  const n = navigator as Navigator & { deviceMemory?: number };
  const lento = almacen()?.getItem(CLAVE_EQUIPO_LENTO) === '1';
  return (
    lento ||
    (n.deviceMemory !== undefined && n.deviceMemory <= 2) ||
    (n.hardwareConcurrency !== undefined && n.hardwareConcurrency <= 2)
  );
}

function movimientoReducido(p: Preferencias): boolean {
  if (p.movimiento === 'reducido') return true;
  const sistema =
    typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  return sistema || equipoModesto();
}

export function aplicarPreferencias(p: Preferencias): void {
  actuales = p;
  if (typeof document !== 'undefined') {
    const raiz = document.documentElement;
    if (p.tema === 'claro') delete raiz.dataset['tema'];
    else raiz.dataset['tema'] = p.tema;
    raiz.dataset['movimiento'] = movimientoReducido(p) ? 'reducido' : 'completo';
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', COLOR_BARRA[p.tema]);
  }
  for (const avisar of suscriptores) avisar();
}

export function guardarPreferencias(p: Preferencias): void {
  try {
    almacen()?.setItem(CLAVE_PREFERENCIAS, JSON.stringify(p));
    almacen()?.removeItem(CLAVE_CONTRASTE_ANTERIOR);
  } catch {
    // Almacenamiento bloqueado: la preferencia dura lo que dure la página.
  }
  aplicarPreferencias(p);
}

export function preferenciasActuales(): Preferencias {
  return actuales;
}

export function suscribirPreferencias(alCambiar: () => void): () => void {
  suscriptores.add(alCambiar);
  return () => suscriptores.delete(alCambiar);
}

/** ¿Debe la interfaz moverse? Lo consultan las transiciones hechas en código. */
export function animacionPermitida(): boolean {
  if (typeof document === 'undefined') return false;
  return document.documentElement.dataset['movimiento'] !== 'reducido';
}

/**
 * Mide unos 60 cuadros al arrancar: si el teléfono no alcanza ~35 cuadros por
 * segundo, pasa a movimiento reducido en esta sesión y en las siguientes. Una
 * animación entrecortada se percibe como lentitud, no como calidad.
 */
export function vigilarRendimiento(): void {
  if (typeof requestAnimationFrame !== 'function') return;
  if (actuales.movimiento === 'reducido' || equipoModesto()) return;
  const tiempos: number[] = [];
  let anterior = 0;
  const medir = (t: number) => {
    if (anterior) tiempos.push(t - anterior);
    anterior = t;
    if (tiempos.length < 60) {
      requestAnimationFrame(medir);
      return;
    }
    tiempos.sort((a, b) => a - b);
    const mediana = tiempos[Math.floor(tiempos.length / 2)] ?? 0;
    if (mediana > 28) {
      try {
        almacen()?.setItem(CLAVE_EQUIPO_LENTO, '1');
      } catch {
        // Sin almacenamiento: se degrada solo en esta sesión.
      }
      aplicarPreferencias(actuales);
    }
  };
  requestAnimationFrame(medir);
}

/**
 * Guion para `<head>`: aplica tema y movimiento antes del primer pintado, sin
 * esperar a React, para que al abrir la aplicación al sol no aparezca un
 * destello con otro tema. Debe coincidir con `leerPreferencias` y
 * `movimientoReducido`.
 */
export const GUION_PREFERENCIAS = `try{var d=document.documentElement,a=localStorage,p={};try{p=JSON.parse(a.getItem('${CLAVE_PREFERENCIAS}')||'{}')}catch(e){}var t=p.tema||(a.getItem('${CLAVE_CONTRASTE_ANTERIOR}')==='alto'?'alto-contraste':'claro');if(t!=='claro')d.dataset.tema=t;var n=navigator,r=p.movimiento==='reducido'||matchMedia('(prefers-reduced-motion: reduce)').matches||a.getItem('${CLAVE_EQUIPO_LENTO}')==='1'||(n.deviceMemory&&n.deviceMemory<=2)||(n.hardwareConcurrency&&n.hardwareConcurrency<=2);d.dataset.movimiento=r?'reducido':'completo'}catch(e){}`;
