'use client';

import { useLiveQuery } from 'dexie-react-hooks';
import { Encabezado } from '@/componentes/encabezado';
import { PantallaCarga } from '@/componentes/estado';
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

  if (!datos) return <PantallaCarga />;

  return (
    <>
      <Encabezado titulo="Actividades pendientes" volverA="/" />
      <main id="contenido" className="contenido">
        <p className="texto-suave">
          Programadas por el administrador. Se actualizan cada vez que hay señal.
        </p>
        {datos.tareas.length === 0 ? (
          <p>No hay actividades pendientes.</p>
        ) : (
          datos.apiarios.map((a) => {
            const delApiario = datos.tareas.filter((t) => t.apiarioId === a.id);
            if (delApiario.length === 0) return null;
            return (
              <section key={a.id} className="pila" aria-labelledby={`tareas-${a.id}`}>
                <h2 id={`tareas-${a.id}`}>{a.nombre}</h2>
                <ListaTareas tareas={delApiario} />
              </section>
            );
          })
        )}
      </main>
    </>
  );
}

export default function PaginaTareas() {
  return (
    <Protegida rol="REGISTRADOR">
      <Tareas />
    </Protegida>
  );
}
