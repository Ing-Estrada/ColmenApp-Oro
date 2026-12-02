import type { RegistroCampo as FilaRegistro } from '@prisma/client';
import type { ValoresRegistro } from '@colmenapp/shared';

/** Un CHECK de la base garantiza estos campos según el tipo; esto lo hace explícito al compilador. */
export function requerido<T>(valor: T | null, campo: string): T {
  if (valor === null) {
    throw new Error(`Registro incoherente: falta «${campo}» pese a la restricción CHECK.`);
  }
  return valor;
}

/**
 * Observaciones originales de una fila de `registro_campo`, en la misma forma
 * que usa la PWA. Es el punto de partida sobre el que se aplican las
 * enmiendas para obtener los valores vigentes (RF-07).
 */
export function valoresDeFila(r: FilaRegistro): ValoresRegistro {
  switch (r.tipo) {
    case 'DIAGNOSTICO':
      return {
        tipo: 'DIAGNOSTICO',
        estadoCamaraCria: requerido(r.estadoCamaraCria, 'estadoCamaraCria'),
        numeroCuadros: requerido(r.numeroCuadros, 'numeroCuadros'),
        postura: requerido(r.postura, 'postura'),
        reservasMiel: requerido(r.reservasMiel, 'reservasMiel'),
        temperamento: requerido(r.temperamento, 'temperamento'),
        faltantes: r.faltantes,
        notas: r.notas,
      };
    case 'COSECHA':
      return {
        tipo: 'COSECHA',
        producto: requerido(r.producto, 'producto'),
        cantidadKg: requerido(r.cantidadKg, 'cantidadKg').toNumber(),
        tipoMiel: r.tipoMiel,
        notas: r.notas,
      };
    case 'SANIDAD':
      return {
        tipo: 'SANIDAD',
        productoAplicado: requerido(r.productoAplicado, 'productoAplicado'),
        motivo: requerido(r.motivo, 'motivo'),
        dosis: requerido(r.dosis, 'dosis').toNumber(),
        unidadDosis: requerido(r.unidadDosis, 'unidadDosis'),
        diasRetiro: r.diasRetiro,
        notas: r.notas,
      };
  }
}
