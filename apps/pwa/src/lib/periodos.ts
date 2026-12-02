import { hoyIso } from './formato';

/** Rango de días de calendario «AAAA-MM-DD», ambos incluidos. */
export interface Periodo {
  readonly desde: string;
  readonly hasta: string;
}

const dos = (n: number) => String(n).padStart(2, '0');

function ultimoDia(anio: number, mes: number): number {
  return new Date(Date.UTC(anio, mes, 0)).getUTCDate();
}

/**
 * Bimestre calendario que contiene la fecha (ene–feb, mar–abr…), con el
 * desplazamiento pedido: 0 el actual, -1 el anterior. El cliente pidió los
 * informes con periodicidad bimensual (RF-05).
 */
export function bimestre(desplazamiento = 0): Periodo {
  const [a, m] = hoyIso().split('-').map(Number) as [number, number];
  let inicio = m - ((m - 1) % 2) + desplazamiento * 2;
  let anio = a;
  while (inicio < 1) {
    inicio += 12;
    anio -= 1;
  }
  while (inicio > 12) {
    inicio -= 12;
    anio += 1;
  }
  const fin = inicio + 1;
  return {
    desde: `${String(anio)}-${dos(inicio)}-01`,
    hasta: `${String(anio)}-${dos(fin)}-${dos(ultimoDia(anio, fin))}`,
  };
}

export function ultimosMeses(meses: number): Periodo {
  const hoy = hoyIso();
  const [a, m, d] = hoy.split('-').map(Number) as [number, number, number];
  const inicio = new Date(Date.UTC(a, m - 1 - meses, d + 1));
  return { desde: inicio.toISOString().slice(0, 10), hasta: hoy };
}

/** Convierte días de calendario de Colombia a instantes ISO para la API. */
export function aInstantes(p: Partial<Periodo>): { desde?: string; hasta?: string } {
  return {
    ...(p.desde ? { desde: `${p.desde}T00:00:00.000-05:00` } : {}),
    ...(p.hasta ? { hasta: `${p.hasta}T23:59:59.999-05:00` } : {}),
  };
}
