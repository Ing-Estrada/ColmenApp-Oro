'use client';

import { useLiveQuery } from 'dexie-react-hooks';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { Encabezado } from '@/componentes/encabezado';
import { Aviso, PantallaCarga } from '@/componentes/estado';
import { IconoCheck, IconoFlecha } from '@/componentes/iconos';
import { Protegida } from '@/componentes/protegida';
import { ListaTareas } from '@/componentes/tareas';
import { bdLocal } from '@/lib/bd-local';
import { hoyIso } from '@/lib/formato';

const diaColombia = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' });
const diaCorto = new Intl.DateTimeFormat('es-CO', {
  day: 'numeric',
  month: 'short',
  timeZone: 'America/Bogota',
});

function Apiario() {
  const id = useSearchParams().get('id') ?? '';

  const datos = useLiveQuery(async () => {
    const [apiario, colmenas, tareas, registros] = await Promise.all([
      bdLocal.apiarios.get(id),
      bdLocal.colmenas.where('apiarioId').equals(id).sortBy('codigo'),
      bdLocal.tareas.where('apiarioId').equals(id).sortBy('fechaObjetivo'),
      bdLocal.registros.toArray(),
    ]);

    // Última visita por colmena: la más reciente entre lo que sabe el servidor
    // (catálogo) y lo guardado en este dispositivo, quizá aún sin enviar.
    const ultima = new Map<string, string>();
    for (const c of colmenas) if (c.ultimoRegistro) ultima.set(c.id, c.ultimoRegistro);
    for (const r of registros) {
      const previa = ultima.get(r.datos.colmenaId);
      if (!previa || r.datos.fechaEvento > previa) ultima.set(r.datos.colmenaId, r.datos.fechaEvento);
    }
    return { apiario: apiario ?? null, colmenas, tareas, ultima };
  }, [id]);

  if (!datos) return <PantallaCarga />;
  if (!datos.apiario) {
    return (
      <>
        <Encabezado titulo="Apiario" volverA="/" />
        <main id="contenido" className="contenido">
          <Aviso tipo="error" titulo="No se encontró el apiario">
            <p>Vuelva al inicio y elíjalo de la lista.</p>
          </Aviso>
        </main>
      </>
    );
  }

  const hoy = hoyIso();
  const visitadaHoy = (colmenaId: string) => {
    const fecha = datos.ultima.get(colmenaId);
    return fecha ? diaColombia.format(new Date(fecha)) === hoy : false;
  };
  const siguiente = datos.colmenas.find((c) => !visitadaHoy(c.id));
  const visitadas = datos.colmenas.filter((c) => visitadaHoy(c.id)).length;

  return (
    <>
      <Encabezado titulo={datos.apiario.nombre} volverA="/" />
      <main id="contenido" className="contenido">
        {siguiente ? (
          <Link
            href={`/registro/diagnostico?colmena=${siguiente.id}`}
            className="boton boton--primario"
          >
            Diagnosticar {siguiente.codigo}
            <IconoFlecha />
          </Link>
        ) : datos.colmenas.length > 0 ? (
          <Aviso tipo="exito" titulo="Todas las colmenas tienen registro hoy">
            <p>Puede agregar otro registro tocando cualquier colmena.</p>
          </Aviso>
        ) : null}

        <section className="pila" aria-labelledby="titulo-colmenas">
          <div className="fila" style={{ justifyContent: 'space-between' }}>
            <h2 id="titulo-colmenas">Colmenas</h2>
            <span className="texto-suave">
              {visitadas} de {datos.colmenas.length} con registro hoy
            </span>
          </div>
          <div className="rejilla-colmenas">
            {datos.colmenas.map((c) => {
              const hoyVisitada = visitadaHoy(c.id);
              const fecha = datos.ultima.get(c.id);
              return (
                <Link
                  key={c.id}
                  href={`/colmena?id=${c.id}`}
                  className={`colmena-boton${hoyVisitada ? ' colmena-boton--visitada' : ''}`}
                >
                  <span className="colmena-boton__codigo">{c.codigo}</span>
                  {hoyVisitada ? (
                    <span className="estado estado--sincronizado">
                      <IconoCheck tamano={20} /> Hoy
                    </span>
                  ) : (
                    <span className="colmena-boton__ultima">
                      {fecha ? `Última: ${diaCorto.format(new Date(fecha))}` : 'Sin registros'}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </section>

        <section className="pila" aria-labelledby="titulo-tareas">
          <h2 id="titulo-tareas">Actividades pendientes</h2>
          <ListaTareas tareas={datos.tareas} />
        </section>
      </main>
    </>
  );
}

export default function PaginaApiario() {
  return (
    <Protegida rol="REGISTRADOR">
      <Suspense fallback={<PantallaCarga />}>
        <Apiario />
      </Suspense>
    </Protegida>
  );
}
