'use client';

import { useLiveQuery } from 'dexie-react-hooks';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { BuscarColmena } from '@/componentes/buscar-colmena';
import { EnlaceCampo } from '@/componentes/enlace-campo';
import { Esqueleto } from '@/componentes/esqueleto';
import { Aviso, EstadoError, EstadoVacio } from '@/componentes/estado';
import { IconoCheck, IconoColmena, IconoFlecha, TAMANO_ICONO } from '@/componentes/iconos';
import { MarcarColmena } from '@/componentes/marcar-colmena';
import { MarcoCampo } from '@/componentes/marco-campo';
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
    const [apiario, colmenas, tareas, registros, borradores] = await Promise.all([
      bdLocal.apiarios.get(id),
      bdLocal.colmenas.where('apiarioId').equals(id).sortBy('codigo'),
      bdLocal.tareas.where('apiarioId').equals(id).sortBy('fechaObjetivo'),
      bdLocal.registros.toArray(),
      bdLocal.borradores.toArray(),
    ]);

    // Última visita por colmena: la más reciente entre lo que sabe el servidor
    // (catálogo) y lo guardado en este dispositivo, quizá aún sin enviar.
    const ultima = new Map<string, string>();
    for (const c of colmenas) if (c.ultimoRegistro) ultima.set(c.id, c.ultimoRegistro);
    for (const r of registros) {
      const previa = ultima.get(r.datos.colmenaId);
      if (!previa || r.datos.fechaEvento > previa)
        ultima.set(r.datos.colmenaId, r.datos.fechaEvento);
    }
    const conBorrador = new Set(borradores.map((b) => b.colmenaId));
    return { apiario: apiario ?? null, colmenas, tareas, ultima, conBorrador };
  }, [id]);

  if (datos && !datos.apiario) {
    return (
      <MarcoCampo
        titulo="Apiario"
        migas={[{ etiqueta: 'Apiarios', href: '/' }, { etiqueta: 'Apiario' }]}
        navegacion
      >
        <EstadoError
          titulo="No se encontró el apiario"
          causa="No está en el catálogo de este teléfono. Vuelva a Apiarios y elíjalo de la lista."
        />
      </MarcoCampo>
    );
  }

  const nombre = datos?.apiario?.nombre ?? 'Apiario';
  const hoy = hoyIso();
  const visitadaHoy = (colmenaId: string) => {
    const fecha = datos?.ultima.get(colmenaId);
    return fecha ? diaColombia.format(new Date(fecha)) === hoy : false;
  };
  const siguiente = datos?.colmenas.find((c) => !visitadaHoy(c.id));
  const visitadas = datos?.colmenas.filter((c) => visitadaHoy(c.id)).length ?? 0;

  return (
    <MarcoCampo
      titulo={nombre}
      migas={[{ etiqueta: 'Apiarios', href: '/' }, { etiqueta: nombre }]}
      navegacion
      listo={datos !== undefined}
      accionFija={
        datos && datos.colmenas.length > 0 ? (
          <>
            {siguiente ? (
              <EnlaceCampo
                href={`/registro/diagnostico?colmena=${siguiente.id}`}
                className="boton boton--primario"
              >
                Inspeccionar <span className="sin-salto">{siguiente.codigo}</span>
                <IconoFlecha />
              </EnlaceCampo>
            ) : null}
            <BuscarColmena apiarioId={id} />
          </>
        ) : undefined
      }
    >
      {!datos ? (
        <Esqueleto forma="rejilla" />
      ) : datos.colmenas.length === 0 ? (
        <EstadoVacio
          icono={<IconoColmena tamano={TAMANO_ICONO.xl} />}
          titulo="Este apiario no tiene colmenas en el teléfono"
        >
          <p>
            Si es la primera visita, marque cada colmena con el código que rotuló. Las que el
            administrador agregue desde el panel aparecen al actualizar el catálogo con señal.
          </p>
          <MarcarColmena apiarioId={id} apiarioNombre={nombre} variante="primario" />
        </EstadoVacio>
      ) : (
        <>
          {!siguiente ? (
            <Aviso tipo="exito" titulo="Todas las colmenas tienen registro hoy">
              <p>Puede agregar otro registro tocando cualquier colmena.</p>
            </Aviso>
          ) : null}

          <section className="pila" aria-labelledby="titulo-colmenas">
            <div className="fila fila--extremos">
              <h2 id="titulo-colmenas">Colmenas</h2>
              <span className="texto-suave">
                {visitadas} de {datos.colmenas.length} con registro hoy
              </span>
            </div>
            <MarcarColmena apiarioId={id} apiarioNombre={nombre} />
            <div className="rejilla-colmenas">
              {datos.colmenas.map((c) => {
                const hoyVisitada = visitadaHoy(c.id);
                const fecha = datos.ultima.get(c.id);
                return (
                  <EnlaceCampo
                    key={c.id}
                    href={`/colmena?id=${c.id}`}
                    compartido
                    className={`colmena-boton${hoyVisitada ? ' colmena-boton--visitada' : ''}`}
                  >
                    <span className="colmena-boton__codigo" data-compartido>
                      {c.codigo}
                    </span>
                    {datos.conBorrador.has(c.id) ? (
                      <span className="estado estado--pendiente">Borrador sin terminar</span>
                    ) : hoyVisitada ? (
                      <span className="estado estado--sincronizado">
                        <IconoCheck tamano={TAMANO_ICONO.s} /> Hoy
                      </span>
                    ) : (
                      <span className="colmena-boton__ultima">
                        {fecha ? `Última: ${diaCorto.format(new Date(fecha))}` : 'Sin registros'}
                      </span>
                    )}
                  </EnlaceCampo>
                );
              })}
            </div>
          </section>

          <section className="pila" aria-labelledby="titulo-tareas">
            <h2 id="titulo-tareas">Actividades pendientes</h2>
            <ListaTareas tareas={datos.tareas} />
          </section>
        </>
      )}
    </MarcoCampo>
  );
}

export default function PaginaApiario() {
  return (
    <Protegida rol="REGISTRADOR">
      <Suspense fallback={null}>
        <Apiario />
      </Suspense>
    </Protegida>
  );
}
