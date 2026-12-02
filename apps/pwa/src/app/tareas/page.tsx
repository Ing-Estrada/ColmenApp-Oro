'use client';

import { useLiveQuery } from 'dexie-react-hooks';
import { Esqueleto } from '@/componentes/esqueleto';
import { EstadoVacio } from '@/componentes/estado';
import { IconoPortapapeles, TAMANO_ICONO } from '@/componentes/iconos';
import { MarcoCampo } from '@/componentes/marco-campo';
import { Protegida } from '@/componentes/protegida';
import { ListaTareas } from '@/componentes/tareas';
import { bdLocal } from '@/lib/bd-local';

/** Actividades pendientes de todos los apiarios, disponibles sin conexión (RF-13). */
function Tareas() {
  const datos = useLiveQuery(async () => {
    const [apiarios, tareas] = await Promise.all([
      bdLocal.apiarios.orderBy('nombre').toArray(),
      bdLocal.tareas.toArray(),
    ]);
    tareas.sort((a, b) => a.fechaObjetivo.localeCompare(b.fechaObjetivo));
    return { apiarios, tareas };
  }, []);

  return (
    <MarcoCampo
      titulo="Actividades"
      migas={[{ etiqueta: 'Actividades' }]}
      navegacion
      listo={datos !== undefined}
    >
      {!datos ? (
        <Esqueleto forma="lista" />
      ) : datos.tareas.length === 0 ? (
        <EstadoVacio
          icono={<IconoPortapapeles tamano={TAMANO_ICONO.xl} />}
          titulo="No hay actividades pendientes"
        >
          <p>Las programa el administrador; aparecen aquí cada vez que hay señal.</p>
        </EstadoVacio>
      ) : (
        <>
          <p className="texto-suave">
            Programadas por el administrador. Se actualizan cada vez que hay señal.
          </p>
          {datos.apiarios.map((a) => {
            const delApiario = datos.tareas.filter((t) => t.apiarioId === a.id);
            if (delApiario.length === 0) return null;
            return (
              <section key={a.id} className="pila" aria-labelledby={`tareas-${a.id}`}>
                <h2 id={`tareas-${a.id}`}>{a.nombre}</h2>
                <ListaTareas tareas={delApiario} />
              </section>
            );
          })}
        </>
      )}
    </MarcoCampo>
  );
}

export default function PaginaTareas() {
  return (
    <Protegida rol="REGISTRADOR">
      <Tareas />
    </Protegida>
  );
}
