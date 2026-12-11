import {
  type CambioCampo,
  ETIQUETAS,
  type RegistroCampo,
  type RegistroVista,
  type ValoresRegistro,
  valoresDeRegistro,
} from '@colmenapp/shared';
import type { EstadoLocal } from './bd-local';

const ZONA = 'America/Bogota';

const fechaHora = new Intl.DateTimeFormat('es-CO', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: ZONA,
});
const soloFecha = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeZone: ZONA });
const decimal = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 3 });

export function formatearFechaHora(valor: string | number | Date): string {
  return fechaHora.format(new Date(valor));
}

const fechaHoraCorta = new Intl.DateTimeFormat('es-CO', {
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: ZONA,
});

/** «1 dic, 10:11 p. m.»: para la franja de identidad, donde el espacio es poco. */
export function formatearFechaHoraCorta(valor: string | number | Date): string {
  return fechaHoraCorta.format(new Date(valor));
}

/** Solo el día de un instante, en la hora de Colombia. */
export function formatearFecha(valor: string | number | Date): string {
  return soloFecha.format(new Date(valor));
}

/** Fecha de calendario «AAAA-MM-DD», sin desplazarla por la zona horaria. */
export function formatearDia(valor: string): string {
  return soloFecha.format(new Date(`${valor}T12:00:00`));
}

export function formatearNumero(valor: number): string {
  return decimal.format(valor);
}

/** Días desde una fecha de calendario hasta hoy; negativo si es futura. */
export function diasDesde(dia: string): number {
  const hoy = new Date();
  hoy.setHours(12, 0, 0, 0);
  return Math.round((hoy.getTime() - new Date(`${dia}T12:00:00`).getTime()) / 86_400_000);
}

/** Hoy en Colombia como «AAAA-MM-DD». */
export function hoyIso(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(new Date());
}

/** Una corrección (RF-07) tal como se muestra en la línea de tiempo. */
export interface CorreccionHistorial {
  readonly idCliente: string;
  readonly motivo: string;
  readonly creadoEn: string;
  readonly autor: string | null;
  readonly cambios: readonly CambioCampo[];
  readonly estado: EstadoLocal;
  readonly mensajeError: string | null;
}

/** Registro listo para la línea de tiempo, venga del dispositivo o del servidor. */
export interface ElementoHistorial {
  readonly idCliente: string;
  readonly tipo: RegistroCampo['tipo'];
  readonly fechaEvento: string;
  /** Valores vigentes: el original con todas sus correcciones aplicadas. */
  readonly valores: ValoresRegistro;
  readonly estado: EstadoLocal;
  readonly registradoPor: string | null;
  /** Lo hizo quien usa el dispositivo: solo así puede corregirlo (RF-07). */
  readonly propio: boolean;
  readonly correcciones: readonly CorreccionHistorial[];
  readonly mensajeError: string | null;
}

/** Observaciones de un registro del servidor, en la forma común. */
export function valoresDeVista(r: RegistroVista): ValoresRegistro | null {
  switch (r.tipo) {
    case 'DIAGNOSTICO':
      if (
        !r.estadoCamaraCria ||
        r.numeroCuadros === null ||
        !r.postura ||
        !r.reservasMiel ||
        !r.temperamento
      ) {
        return null;
      }
      return {
        tipo: 'DIAGNOSTICO',
        estadoCamaraCria: r.estadoCamaraCria,
        numeroCuadros: r.numeroCuadros,
        postura: r.postura,
        reservasMiel: r.reservasMiel,
        temperamento: r.temperamento,
        faltantes: r.faltantes,
        notas: r.notas,
      };
    case 'COSECHA':
      if (!r.producto || r.cantidadKg === null) return null;
      return {
        tipo: 'COSECHA',
        producto: r.producto,
        cantidadKg: r.cantidadKg,
        tipoMiel: r.tipoMiel,
        notas: r.notas,
      };
    case 'SANIDAD':
      if (!r.productoAplicado || !r.motivo || r.dosis === null || !r.unidadDosis) return null;
      return {
        tipo: 'SANIDAD',
        productoAplicado: r.productoAplicado,
        motivo: r.motivo,
        dosis: r.dosis,
        unidadDosis: r.unidadDosis,
        diasRetiro: r.diasRetiro,
        notas: r.notas,
      };
  }
}

export function detallesDeValores(v: ValoresRegistro): string[] {
  switch (v.tipo) {
    case 'DIAGNOSTICO':
      return [
        `Cámara de cría: ${ETIQUETAS.estadoCamaraCria[v.estadoCamaraCria]}`,
        `${String(v.numeroCuadros)} cuadros`,
        ETIQUETAS.postura[v.postura],
        `Reservas de miel: ${ETIQUETAS.nivelReservaMiel[v.reservasMiel]}`,
        `Temperamento: ${ETIQUETAS.temperamento[v.temperamento]}`,
        ...(v.faltantes.length ? [`Faltantes: ${v.faltantes.join(', ')}`] : []),
      ];
    case 'COSECHA':
      return [
        `${ETIQUETAS.productoCosecha[v.producto]}: ${formatearNumero(v.cantidadKg)} kg`,
        ...(v.tipoMiel ? [ETIQUETAS.tipoMiel[v.tipoMiel]] : []),
      ];
    case 'SANIDAD':
      return [
        `${v.productoAplicado} — ${formatearNumero(v.dosis)} ${ETIQUETAS.unidadDosis[v.unidadDosis]}`,
        `Motivo: ${v.motivo}`,
        ...(v.diasRetiro !== null ? [`Retiro: ${String(v.diasRetiro)} días`] : []),
      ];
  }
}

/** RF-R: quién acompañó la visita, al final del detalle. */
const conAcompanante = (detalles: string[], acompanante: string | null | undefined) =>
  acompanante ? [...detalles, `Acompañante: ${acompanante}`] : detalles;

export function detallesDeRegistro(r: RegistroCampo): string[] {
  return conAcompanante(detallesDeValores(valoresDeRegistro(r)), r.acompanante);
}

export function detallesDeVista(r: RegistroVista): string[] {
  const v = valoresDeVista(r);
  return v ? conAcompanante(detallesDeValores(v), r.acompanante) : [];
}

export const ETIQUETA_ESTADO_LOCAL: Record<EstadoLocal, string> = {
  PENDIENTE: 'Guardado en el dispositivo',
  ENVIANDO: 'Enviando',
  SINCRONIZADO: 'Sincronizado',
  REQUIERE_REVISION: 'Requiere revisión',
};
