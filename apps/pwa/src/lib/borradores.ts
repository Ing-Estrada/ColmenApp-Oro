import type { RegistroCampo } from '@colmenapp/shared';
import { type BorradorInspeccion, bdLocal } from './bd-local';

/**
 * Borradores de inspección: guardado por paso y reanudación (docs/12, §4).
 *
 * Hay a lo sumo un borrador por colmena. Ninguna función de este módulo
 * borra un borrador sin que el usuario lo pida: completar lo convierte en
 * registro y descartar exige confirmación y ofrece «Deshacer».
 */

export function leerBorrador(colmenaId: string): Promise<BorradorInspeccion | undefined> {
  return bdLocal.borradores.where('colmenaId').equals(colmenaId).first();
}

/** El borrador tocado más recientemente: es el que se ofrece continuar al abrir. */
export async function borradorReciente(): Promise<BorradorInspeccion | undefined> {
  return bdLocal.borradores.orderBy('actualizadoEn').last();
}

/** Guarda el borrador y devuelve el momento del guardado, para el sello visible. */
export async function guardarBorrador(b: BorradorInspeccion): Promise<number> {
  const actualizadoEn = Date.now();
  await bdLocal.borradores.put({ ...b, actualizadoEn });
  return actualizadoEn;
}

/** Descarta y devuelve el borrador, para poder deshacer durante 5 s. */
export async function descartarBorrador(id: string): Promise<BorradorInspeccion | undefined> {
  return bdLocal.transaction('rw', bdLocal.borradores, async () => {
    const borrador = await bdLocal.borradores.get(id);
    await bdLocal.borradores.delete(id);
    return borrador;
  });
}

export async function restaurarBorrador(b: BorradorInspeccion): Promise<void> {
  await bdLocal.borradores.put(b);
}

/**
 * Convierte el borrador en un registro de la cola de envío. Es una sola
 * transacción: o queda el registro y desaparece el borrador, o no cambia nada.
 * Nunca pueden existir los dos, ni ninguno de los dos.
 */
export async function completarBorrador(id: string, registro: RegistroCampo): Promise<void> {
  await bdLocal.transaction('rw', [bdLocal.registros, bdLocal.borradores], async () => {
    await bdLocal.registros.put({
      idCliente: registro.idCliente,
      datos: registro,
      estado: 'PENDIENTE',
      intentos: 0,
      reintentarEn: Date.now(),
      mensajeError: null,
      registroIdServidor: null,
      creadoEn: Date.now(),
      sincronizadoEn: null,
    });
    await bdLocal.borradores.delete(id);
  });
}
