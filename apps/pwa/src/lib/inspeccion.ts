import type {
  Coordenadas,
  EstadoCamaraCria,
  NivelReservaMiel,
  Postura,
  RegistroCampo,
  Temperamento,
} from '@colmenapp/shared';

/**
 * Inspección (diagnóstico, RF-01) como tarea lineal de seis pasos.
 *
 * Son los siete datos del formulario del cliente. Las cuatro escalas ocupan un
 * paso cada una y avanzan solas al tocar una opción, para no añadir toques:
 * la meta es menos de 90 segundos por colmena (RNF-11). El conteo de cuadros
 * pide «Siguiente» porque se ajusta con varios toques, y el último paso reúne
 * lo opcional (faltantes y notas) con el resumen y el guardado.
 */

export interface ValoresInspeccion {
  estadoCamaraCria?: EstadoCamaraCria;
  numeroCuadros?: number;
  postura?: Postura;
  reservasMiel?: NivelReservaMiel;
  temperamento?: Temperamento;
  faltantes?: string[];
  notas?: string;
  acompanante?: string;
}

export type ClavePaso =
  'estadoCamaraCria' | 'numeroCuadros' | 'postura' | 'reservasMiel' | 'temperamento' | 'cierre';

export interface DefinicionPaso {
  readonly clave: ClavePaso;
  /** Nombre corto para el indicador: «Paso 3 de 6 · Postura». */
  readonly titulo: string;
  readonly pregunta: string;
  /** Las escalas avanzan solas al elegir; el conteo y el cierre, con un botón. */
  readonly avanzaAlElegir: boolean;
}

export const PASOS_INSPECCION: readonly DefinicionPaso[] = [
  {
    clave: 'estadoCamaraCria',
    titulo: 'Cámara de cría',
    pregunta: '¿Cómo está la cámara de cría?',
    avanzaAlElegir: true,
  },
  {
    clave: 'numeroCuadros',
    titulo: 'Cuadros',
    pregunta: '¿Cuántos cuadros tiene?',
    avanzaAlElegir: false,
  },
  { clave: 'postura', titulo: 'Postura', pregunta: '¿Cómo es la postura?', avanzaAlElegir: true },
  {
    clave: 'reservasMiel',
    titulo: 'Reservas de miel',
    pregunta: '¿Cuántas reservas de miel tiene?',
    avanzaAlElegir: true,
  },
  {
    clave: 'temperamento',
    titulo: 'Temperamento',
    pregunta: '¿Cómo está el temperamento de la colonia?',
    avanzaAlElegir: true,
  },
  {
    clave: 'cierre',
    titulo: 'Faltantes y notas',
    pregunta: '¿Le falta algo? Revise y guarde.',
    avanzaAlElegir: false,
  },
];

export const TOTAL_PASOS = PASOS_INSPECCION.length;

export function definicionPaso(paso: number): DefinicionPaso {
  const indice = Math.min(Math.max(paso, 1), TOTAL_PASOS) - 1;
  return PASOS_INSPECCION[indice] ?? (PASOS_INSPECCION[0] as DefinicionPaso);
}

/** ¿Tiene respuesta el paso? El cierre es opcional y siempre cuenta como respondido. */
export function pasoRespondido(paso: number, v: ValoresInspeccion): boolean {
  const clave = definicionPaso(paso).clave;
  if (clave === 'cierre') return true;
  return v[clave] !== undefined;
}

/** Primer paso sin respuesta; si están todos, el cierre. Es donde se reanuda. */
export function primerPasoPendiente(v: ValoresInspeccion): number {
  for (let paso = 1; paso < TOTAL_PASOS; paso += 1) {
    if (!pasoRespondido(paso, v)) return paso;
  }
  return TOTAL_PASOS;
}

/**
 * Paso que se muestra para el que pide la URL: no se puede saltar a un paso
 * posterior al primero sin responder (un enlace viejo o un `?paso=6` escrito a
 * mano no deben dejar guardar una inspección incompleta).
 */
export function pasoValido(pedido: number | null, v: ValoresInspeccion): number {
  const tope = primerPasoPendiente(v);
  if (pedido === null || !Number.isInteger(pedido) || pedido < 1) return tope;
  return Math.min(pedido, tope);
}

/** Pasos obligatorios todavía sin respuesta, por nombre, para el resumen. */
export function pasosFaltantes(v: ValoresInspeccion): DefinicionPaso[] {
  return PASOS_INSPECCION.filter((p, i) => p.clave !== 'cierre' && !pasoRespondido(i + 1, v));
}

export function respuestasDadas(v: ValoresInspeccion): number {
  return PASOS_INSPECCION.filter((p, i) => p.clave !== 'cierre' && pasoRespondido(i + 1, v)).length;
}

/**
 * Arma el registro de campo con los datos del borrador. La fecha del evento es
 * la de inicio de la visita, no la del guardado: si la inspección se reanuda
 * horas después, el registro conserva cuándo se observó la colmena.
 */
export function aRegistroDiagnostico(
  b: {
    id: string;
    colmenaId: string;
    iniciadoEn: string;
    coordenadas: Coordenadas | null;
    valores: ValoresInspeccion;
  },
  ahora: Date,
): Partial<RegistroCampo> & { tipo: 'DIAGNOSTICO' } {
  const v = b.valores;
  const notas = v.notas?.trim();
  const acompanante = v.acompanante?.trim();
  return {
    tipo: 'DIAGNOSTICO',
    idCliente: b.id,
    colmenaId: b.colmenaId,
    fechaEvento: b.iniciadoEn,
    capturadoEn: ahora.toISOString(),
    ...(b.coordenadas ? { coordenadas: b.coordenadas } : {}),
    ...(v.estadoCamaraCria ? { estadoCamaraCria: v.estadoCamaraCria } : {}),
    ...(v.numeroCuadros !== undefined ? { numeroCuadros: v.numeroCuadros } : {}),
    ...(v.postura ? { postura: v.postura } : {}),
    ...(v.reservasMiel ? { reservasMiel: v.reservasMiel } : {}),
    ...(v.temperamento ? { temperamento: v.temperamento } : {}),
    ...(v.faltantes?.length ? { faltantes: v.faltantes } : {}),
    ...(notas ? { notas } : {}),
    ...(acompanante ? { acompanante } : {}),
  };
}
