import { ETIQUETAS, type RegistroCampo, type RegistroVista } from '@colmenapp/shared';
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

/** Registro listo para la línea de tiempo, venga del dispositivo o del servidor. */
export interface ElementoHistorial {
  readonly idCliente: string;
  readonly tipo: RegistroCampo['tipo'];
  readonly fechaEvento: string;
  readonly detalles: string[];
  readonly notas: string | null;
  readonly estado: EstadoLocal;
  readonly registradoPor: string | null;
  readonly enmiendas: number;
  readonly mensajeError: string | null;
}

export function detallesDeRegistro(r: RegistroCampo): string[] {
  switch (r.tipo) {
    case 'DIAGNOSTICO':
      return [
        `Cámara de cría: ${ETIQUETAS.estadoCamaraCria[r.estadoCamaraCria]}`,
        `${String(r.numeroCuadros)} cuadros`,
        ETIQUETAS.postura[r.postura],
        `Reservas de miel: ${ETIQUETAS.nivelReservaMiel[r.reservasMiel]}`,
        `Temperamento: ${ETIQUETAS.temperamento[r.temperamento]}`,
        ...(r.faltantes?.length ? [`Faltantes: ${r.faltantes.join(', ')}`] : []),
      ];
    case 'COSECHA':
      return [
        `${ETIQUETAS.productoCosecha[r.producto]}: ${formatearNumero(r.cantidadKg)} kg`,
        ...(r.tipoMiel ? [ETIQUETAS.tipoMiel[r.tipoMiel]] : []),
      ];
    case 'SANIDAD':
      return [
        `${r.productoAplicado} — ${formatearNumero(r.dosis)} ${ETIQUETAS.unidadDosis[r.unidadDosis]}`,
        `Motivo: ${r.motivo}`,
        ...(r.diasRetiro !== undefined ? [`Retiro: ${String(r.diasRetiro)} días`] : []),
      ];
  }
}

export function detallesDeVista(r: RegistroVista): string[] {
  const d: string[] = [];
  if (r.tipo === 'DIAGNOSTICO') {
    if (r.estadoCamaraCria) d.push(`Cámara de cría: ${ETIQUETAS.estadoCamaraCria[r.estadoCamaraCria]}`);
    if (r.numeroCuadros !== null) d.push(`${String(r.numeroCuadros)} cuadros`);
    if (r.postura) d.push(ETIQUETAS.postura[r.postura]);
    if (r.reservasMiel) d.push(`Reservas de miel: ${ETIQUETAS.nivelReservaMiel[r.reservasMiel]}`);
    if (r.temperamento) d.push(`Temperamento: ${ETIQUETAS.temperamento[r.temperamento]}`);
    if (r.faltantes.length) d.push(`Faltantes: ${r.faltantes.join(', ')}`);
  } else if (r.tipo === 'COSECHA') {
    if (r.producto && r.cantidadKg !== null) {
      d.push(`${ETIQUETAS.productoCosecha[r.producto]}: ${formatearNumero(r.cantidadKg)} kg`);
    }
    if (r.tipoMiel) d.push(ETIQUETAS.tipoMiel[r.tipoMiel]);
  } else {
    if (r.productoAplicado && r.dosis !== null && r.unidadDosis) {
      d.push(
        `${r.productoAplicado} — ${formatearNumero(r.dosis)} ${ETIQUETAS.unidadDosis[r.unidadDosis]}`,
      );
    }
    if (r.motivo) d.push(`Motivo: ${r.motivo}`);
    if (r.diasRetiro !== null) d.push(`Retiro: ${String(r.diasRetiro)} días`);
  }
  return d;
}

export const ETIQUETA_ESTADO_LOCAL: Record<EstadoLocal, string> = {
  PENDIENTE: 'Guardado en el dispositivo',
  ENVIANDO: 'Enviando',
  SINCRONIZADO: 'Sincronizado',
  REQUIERE_REVISION: 'Requiere revisión',
};
