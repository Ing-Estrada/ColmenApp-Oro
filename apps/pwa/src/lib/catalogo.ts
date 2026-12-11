import type { CatalogoCampo, UsuarioSesion } from '@colmenapp/shared';
import { apiJson } from './api';
import { bdLocal } from './bd-local';

/**
 * Catálogo local: apiarios, colmenas y actividades pendientes, para registrar
 * sin red (docs/05, sección 7).
 */

/** Pasados estos días sin actualizar, se advierte sin bloquear el registro. */
export const DIAS_CADUCIDAD_CATALOGO = 30;

export async function descargarCatalogo(): Promise<void> {
  const catalogo = await apiJson<CatalogoCampo>('/catalogo');
  const ahora = Date.now();

  await bdLocal.transaction(
    'rw',
    [bdLocal.apiarios, bdLocal.colmenas, bdLocal.tareas, bdLocal.metadatos, bdLocal.altasColmena],
    async () => {
      // Reemplazo completo: así desaparecen también las colmenas dadas de baja.
      await Promise.all([
        bdLocal.apiarios.clear(),
        bdLocal.colmenas.clear(),
        bdLocal.tareas.clear(),
      ]);
      await bdLocal.apiarios.bulkPut(
        catalogo.apiarios.map((a) => ({
          id: a.id,
          nombre: a.nombre,
          vereda: a.vereda,
          latitud: a.latitud,
          longitud: a.longitud,
          actualizadoEn: ahora,
        })),
      );
      await bdLocal.colmenas.bulkPut(
        catalogo.colmenas.map((c) => ({ ...c, actualizadoEn: ahora })),
      );
      // Las colmenas marcadas en campo que el servidor aún no tiene siguen
      // en el teléfono: sin esto desaparecerían junto con sus registros.
      const enServidor = new Set(catalogo.colmenas.map((c) => c.id));
      const altas = await bdLocal.altasColmena
        .where('estado')
        .anyOf('PENDIENTE', 'ENVIANDO', 'REQUIERE_REVISION')
        .toArray();
      await bdLocal.colmenas.bulkPut(
        altas
          .filter((a) => !enServidor.has(a.idCliente))
          .map((a) => ({
            id: a.idCliente,
            codigo: a.datos.codigo,
            apiarioId: a.datos.apiarioId,
            apiarioNombre: a.apiarioNombre,
            estado: 'ACTIVA',
            ultimoRegistro: null,
            actualizadoEn: ahora,
          })),
      );
      await bdLocal.tareas.bulkPut(
        catalogo.tareas.map((t) => ({
          id: t.id,
          descripcion: t.descripcion,
          apiarioId: t.apiarioId,
          apiarioNombre: t.apiarioNombre,
          colmenaId: t.colmenaId,
          colmenaCodigo: t.colmenaCodigo,
          fechaObjetivo: t.fechaObjetivo,
          estado: t.estado,
          actualizadoEn: ahora,
        })),
      );
      await bdLocal.metadatos.put({ clave: 'ultimaDescargaCatalogo', valor: catalogo.generadoEn });
    },
  );
}

/** Descarga el catálogo si hay red y la última descarga tiene más de `minutos`. */
export async function actualizarCatalogoSiCorresponde(minutos = 10): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  const ultima = await bdLocal.metadatos.get('ultimaDescargaCatalogo');
  if (ultima && Date.now() - new Date(ultima.valor).getTime() < minutos * 60_000) return;
  try {
    await descargarCatalogo();
  } catch {
    // Sin red o sesión terminada: se trabaja con el catálogo que ya hay.
  }
}

export async function leerPerfil(): Promise<UsuarioSesion | null> {
  const registro = await bdLocal.metadatos.get('perfil');
  if (!registro) return null;
  try {
    return JSON.parse(registro.valor) as UsuarioSesion;
  } catch {
    return null;
  }
}

export async function guardarPerfil(usuario: UsuarioSesion): Promise<void> {
  await bdLocal.metadatos.put({ clave: 'perfil', valor: JSON.stringify(usuario) });
}

export async function borrarPerfil(): Promise<void> {
  await bdLocal.metadatos.delete('perfil');
}
