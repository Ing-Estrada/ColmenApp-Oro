import {
  type RegistroVista,
  type ValoresRegistro,
  aplicarCorrecciones,
  valoresDeRegistro,
} from '@colmenapp/shared';
import type { EnmiendaLocal, RegistroLocal } from './bd-local';
import { type CorreccionHistorial, type ElementoHistorial, valoresDeVista } from './formato';

/**
 * Valores vigentes de un registro en el dispositivo (RF-07).
 *
 * Se parte del dato más completo disponible —el del servidor, que ya incluye
 * las correcciones hechas desde cualquier dispositivo, o el original guardado
 * aquí cuando no hay red— y se le aplican encima las correcciones de este
 * dispositivo que el servidor todavía no tiene. Así el apicultor ve el valor
 * corregido en cuanto guarda, con o sin señal.
 */
export function combinar(
  local: RegistroLocal | undefined,
  remoto: RegistroVista | undefined,
  enmiendasLocales: readonly EnmiendaLocal[],
  usuarioId: string | null,
): ElementoHistorial | null {
  const base = remoto ? valoresDeVista(remoto) : local ? valoresDeRegistro(local.datos) : null;
  if (!base) return null;

  const enServidor = new Set(remoto?.correcciones.map((c) => c.idCliente) ?? []);
  const pendientes = enmiendasLocales
    .filter((e) => !enServidor.has(e.idCliente))
    .sort((a, b) => a.creadoEn - b.creadoEn);

  const { valores, cambios } = aplicarCorrecciones(
    base,
    pendientes.map((e) => ({ correcciones: e.datos.correcciones })),
  );

  const correcciones: CorreccionHistorial[] = [
    ...(remoto?.correcciones.map((c) => ({
      idCliente: c.idCliente,
      motivo: c.motivo,
      creadoEn: c.creadoEn,
      autor: c.autor,
      cambios: c.cambios,
      estado: 'SINCRONIZADO' as const,
      mensajeError: null,
    })) ?? []),
    ...pendientes.map((e, i) => ({
      idCliente: e.idCliente,
      motivo: e.datos.motivo,
      creadoEn: e.datos.capturadoEn,
      autor: null,
      cambios: cambios[i] ?? [],
      estado: e.estado,
      mensajeError: e.mensajeError,
    })),
  ];

  const tipo = remoto?.tipo ?? local?.datos.tipo;
  const fechaEvento = remoto?.fechaEvento ?? local?.datos.fechaEvento;
  if (!tipo || !fechaEvento) return null;

  return {
    idCliente: remoto?.idCliente ?? local?.idCliente ?? '',
    tipo,
    fechaEvento,
    valores,
    estado: remoto ? 'SINCRONIZADO' : (local?.estado ?? 'SINCRONIZADO'),
    registradoPor: remoto?.registradoPor ?? null,
    // Lo guardado en este dispositivo lo hizo quien tiene la sesión; lo que
    // viene del servidor se compara con el autor. El servidor lo vuelve a
    // verificar al recibir la corrección.
    propio: remoto ? remoto.registradoPorId === usuarioId : true,
    correcciones,
    mensajeError: local?.mensajeError ?? null,
  };
}

/** Une lo guardado en el dispositivo con lo del servidor, del más reciente al más antiguo. */
export function historial(
  locales: readonly RegistroLocal[],
  remotos: readonly RegistroVista[] | null,
  enmiendas: readonly EnmiendaLocal[],
  usuarioId: string | null,
): ElementoHistorial[] {
  const porOriginal = new Map<string, EnmiendaLocal[]>();
  for (const e of enmiendas) {
    const lista = porOriginal.get(e.datos.idClienteOriginal) ?? [];
    lista.push(e);
    porOriginal.set(e.datos.idClienteOriginal, lista);
  }

  const localPorId = new Map(locales.map((r) => [r.idCliente, r]));
  const remotoPorId = new Map((remotos ?? []).map((r) => [r.idCliente, r]));
  const ids = new Set([...localPorId.keys(), ...remotoPorId.keys()]);

  const elementos: ElementoHistorial[] = [];
  for (const id of ids) {
    const elemento = combinar(
      localPorId.get(id),
      remotoPorId.get(id),
      porOriginal.get(id) ?? [],
      usuarioId,
    );
    if (elemento) elementos.push(elemento);
  }
  return elementos.sort((a, b) => b.fechaEvento.localeCompare(a.fechaEvento));
}

/** Valores que cambian entre dos estados del registro, para armar la corrección. */
export function diferencias(
  vigentes: ValoresRegistro,
  editados: ValoresRegistro,
): Record<string, unknown> {
  const cambios: Record<string, unknown> = {};
  const a = vigentes as unknown as Record<string, unknown>;
  const b = editados as unknown as Record<string, unknown>;
  for (const campo of Object.keys(b)) {
    if (campo === 'tipo') continue;
    const antes = a[campo];
    const despues = b[campo];
    const iguales =
      Array.isArray(antes) && Array.isArray(despues)
        ? antes.length === despues.length && antes.every((v, i) => v === despues[i])
        : antes === despues;
    if (!iguales) cambios[campo] = despues;
  }
  return cambios;
}
