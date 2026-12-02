'use client';

import type { Coordenadas, RegistroCampo, TipoRegistro } from '@colmenapp/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { type BorradorRegistro, bdLocal } from './bd-local';
import { nuevoUuid } from './uuid';

/**
 * Borradores de registro: guardado mientras se captura y reanudación
 * (docs/12, sección 4).
 *
 * Hay a lo sumo un borrador por colmena y tipo. Ninguna función de este
 * módulo borra un borrador sin que el usuario lo pida: completar lo convierte
 * en registro y descartar exige confirmación y ofrece «Deshacer».
 */

export const NOMBRE_TAREA: Record<TipoRegistro, string> = {
  DIAGNOSTICO: 'inspección',
  COSECHA: 'cosecha',
  SANIDAD: 'registro de sanidad',
};

export const RUTA_TAREA: Record<TipoRegistro, string> = {
  DIAGNOSTICO: '/registro/diagnostico',
  COSECHA: '/registro/cosecha',
  SANIDAD: '/registro/sanidad',
};

export async function leerBorrador(
  colmenaId: string,
  tipo: TipoRegistro,
): Promise<BorradorRegistro | undefined> {
  const deLaColmena = await bdLocal.borradores.where('colmenaId').equals(colmenaId).toArray();
  return deLaColmena.find((b) => b.tipo === tipo);
}

/** El borrador tocado más recientemente: es el que se ofrece continuar al abrir. */
export async function borradorReciente(): Promise<BorradorRegistro | undefined> {
  return bdLocal.borradores.orderBy('actualizadoEn').last();
}

/** Guarda el borrador y devuelve el momento del guardado, para el sello visible. */
export async function guardarBorrador(b: Omit<BorradorRegistro, 'actualizadoEn'>): Promise<number> {
  const actualizadoEn = Date.now();
  await bdLocal.borradores.put({ ...b, actualizadoEn });
  return actualizadoEn;
}

/** Descarta y devuelve el borrador, para poder deshacer durante 5 s. */
export async function descartarBorrador(id: string): Promise<BorradorRegistro | undefined> {
  return bdLocal.transaction('rw', bdLocal.borradores, async () => {
    const borrador = await bdLocal.borradores.get(id);
    await bdLocal.borradores.delete(id);
    return borrador;
  });
}

export async function restaurarBorrador(b: BorradorRegistro): Promise<void> {
  await bdLocal.borradores.put(b);
}

/**
 * Convierte el borrador en un registro de la cola de envío. Es una sola
 * transacción: o queda el registro y desaparece el borrador, o no cambia nada.
 * Nunca pueden existir los dos, ni faltar los dos.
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

/** ¿Tiene el borrador algún dato? Uno vacío no se ofrece reanudar. */
export function tieneDatos(valores: Record<string, unknown>): boolean {
  return Object.values(valores).some((v) =>
    Array.isArray(v) ? v.length > 0 : typeof v === 'string' ? v.trim() !== '' : v !== undefined,
  );
}

// ─── Gancho para los formularios ─────────────────────────────────────────────

export interface EstadoBorrador {
  /** `undefined` mientras se busca un borrador previo de esta colmena. */
  readonly cargado: BorradorRegistro | null | undefined;
  readonly id: string;
  readonly iniciadoEn: string;
  readonly guardadoEn: number | null;
  /** Guarda de inmediato (avanzar de paso, elegir una opción). */
  guardar: (valores: Record<string, unknown>, paso?: number) => Promise<void>;
  /** Guarda tras una pausa breve (texto que se está escribiendo o dictando). */
  guardarPronto: (valores: Record<string, unknown>, paso?: number) => void;
  /** Coordenadas del GPS, en cuanto las haya; la primera lectura buena se conserva. */
  fijarCoordenadas: (c: Coordenadas | null) => void;
  leerCoordenadas: () => Coordenadas | null;
  /**
   * Convierte el borrador en registro (completarBorrador). Como descartar,
   * cancela el guardado en espera y no admite más: sin esto, la nota dictada
   * justo antes de «Guardar» revivía el borrador de un registro ya guardado y
   * Apiarios ofrecía «Continuar» algo terminado. Si falla, el borrador sigue.
   */
  completar: (registro: RegistroCampo) => Promise<void>;
  /**
   * Borra el borrador y devuelve lo borrado, para «Deshacer». Cancela el
   * guardado que estuviera en espera y no admite más: sin esto, el guardado
   * diferido (o el que se hace al salir de la pantalla) lo volvía a crear.
   */
  descartar: () => Promise<BorradorRegistro | undefined>;
  /** Vuelve a empezar con un borrador nuevo (tras descartar). */
  reiniciar: () => void;
}

export function useBorrador(colmenaId: string, tipo: TipoRegistro): EstadoBorrador {
  const [cargado, setCargado] = useState<BorradorRegistro | null | undefined>(undefined);
  const [id, setId] = useState(() => nuevoUuid());
  const [iniciadoEn, setIniciadoEn] = useState(() => new Date().toISOString());
  const [guardadoEn, setGuardadoEn] = useState<number | null>(null);
  const coordenadas = useRef<Coordenadas | null>(null);
  const ultimo = useRef<{ valores: Record<string, unknown>; paso: number } | null>(null);
  const pendiente = useRef<number | null>(null);
  /** Completado o descartado: nada de lo que quede por guardar lo revive. */
  const cerrado = useRef(false);

  const cancelarPendiente = useCallback(() => {
    if (pendiente.current !== null) window.clearTimeout(pendiente.current);
    pendiente.current = null;
  }, []);

  useEffect(() => {
    let vigente = true;
    void leerBorrador(colmenaId, tipo).then((b) => {
      if (!vigente) return;
      if (b) {
        setId(b.id);
        setIniciadoEn(b.iniciadoEn);
        setGuardadoEn(b.actualizadoEn);
        coordenadas.current = b.coordenadas;
        ultimo.current = { valores: b.valores, paso: b.paso };
      }
      setCargado(b ?? null);
    });
    return () => {
      vigente = false;
    };
  }, [colmenaId, tipo]);

  const guardar = useCallback(
    async (valores: Record<string, unknown>, paso?: number) => {
      cancelarPendiente();
      if (cerrado.current) return;
      const p = paso ?? ultimo.current?.paso ?? 1;
      ultimo.current = { valores, paso: p };
      // Un formulario sin ningún dato no deja borrador que reanudar.
      if (!tieneDatos(valores)) return;
      const momento = await guardarBorrador({
        id,
        colmenaId,
        tipo,
        paso: p,
        valores,
        coordenadas: coordenadas.current,
        iniciadoEn,
      });
      setGuardadoEn(momento);
    },
    [id, colmenaId, tipo, iniciadoEn, cancelarPendiente],
  );

  const guardarPronto = useCallback(
    (valores: Record<string, unknown>, paso?: number) => {
      cancelarPendiente();
      if (cerrado.current) return;
      ultimo.current = { valores, paso: paso ?? ultimo.current?.paso ?? 1 };
      pendiente.current = window.setTimeout(() => void guardar(valores, paso), 400);
    },
    [guardar, cancelarPendiente],
  );

  // Lo que quedó por guardar se guarda al salir de la pantalla.
  useEffect(
    () => () => {
      if (pendiente.current !== null && ultimo.current) {
        window.clearTimeout(pendiente.current);
        void guardar(ultimo.current.valores, ultimo.current.paso);
      }
    },
    [guardar],
  );

  const fijarCoordenadas = useCallback((c: Coordenadas | null) => {
    if (c && !coordenadas.current) coordenadas.current = c;
  }, []);

  const completar = useCallback(
    async (registro: RegistroCampo) => {
      cerrado.current = true;
      cancelarPendiente();
      try {
        await completarBorrador(id, registro);
        ultimo.current = null;
      } catch (error) {
        // No se guardó: el borrador sigue y lo último capturado se vuelve a guardar.
        cerrado.current = false;
        const pendienteDeGuardar = ultimo.current;
        if (pendienteDeGuardar) {
          pendiente.current = window.setTimeout(
            () => void guardar(pendienteDeGuardar.valores, pendienteDeGuardar.paso),
            400,
          );
        }
        throw error;
      }
    },
    [id, cancelarPendiente, guardar],
  );

  const descartar = useCallback(async () => {
    cerrado.current = true;
    cancelarPendiente();
    ultimo.current = null;
    return descartarBorrador(id);
  }, [id, cancelarPendiente]);

  const reiniciar = useCallback(() => {
    cancelarPendiente();
    cerrado.current = false;
    setId(nuevoUuid());
    setIniciadoEn(new Date().toISOString());
    setGuardadoEn(null);
    coordenadas.current = null;
    ultimo.current = null;
  }, [cancelarPendiente]);

  const leerCoordenadas = useCallback(() => coordenadas.current, []);

  return {
    cargado,
    id,
    iniciadoEn,
    guardadoEn,
    guardar,
    guardarPronto,
    fijarCoordenadas,
    leerCoordenadas,
    completar,
    descartar,
    reiniciar,
  };
}
