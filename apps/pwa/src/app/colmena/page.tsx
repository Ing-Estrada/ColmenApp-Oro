'use client';

import { ETIQUETAS, type Pagina, type RegistroVista } from '@colmenapp/shared';
import { useLiveQuery } from 'dexie-react-hooks';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Encabezado, useEnLinea } from '@/componentes/encabezado';
import { Aviso, IndicadorEstado, PantallaCarga } from '@/componentes/estado';
import { IconoGotero, IconoLupa, IconoTarro } from '@/componentes/iconos';
import { Protegida } from '@/componentes/protegida';
import { ListaTareas } from '@/componentes/tareas';
import { ErrorApi, apiJson, consulta } from '@/lib/api';
import { bdLocal } from '@/lib/bd-local';
import {
  type ElementoHistorial,
  detallesDeRegistro,
  detallesDeVista,
  formatearFechaHora,
} from '@/lib/formato';

/**
 * Línea de tiempo de la colmena (RF-09): «qué le hice». Une lo guardado en el
 * dispositivo —con su estado de envío— y, si hay red, lo que ya está en el
 * servidor, incluido lo registrado desde otros dispositivos.
 */
function Historial({ colmenaId }: { colmenaId: string }) {
  const enLinea = useEnLinea();
  const [remotos, setRemotos] = useState<RegistroVista[] | null>(null);
  const [errorRemoto, setErrorRemoto] = useState<string | null>(null);

  const locales = useLiveQuery(
    () => bdLocal.registros.filter((r) => r.datos.colmenaId === colmenaId).toArray(),
    [colmenaId],
  );

  useEffect(() => {
    if (!enLinea) return;
    let vigente = true;
    apiJson<Pagina<RegistroVista>>(`/registros${consulta({ colmenaId, porPagina: 50 })}`)
      .then((p) => {
        if (vigente) {
          setRemotos(p.elementos);
          setErrorRemoto(null);
        }
      })
      .catch((e: unknown) => {
        if (vigente) setErrorRemoto(e instanceof ErrorApi ? e.message : 'No se pudo consultar.');
      });
    return () => {
      vigente = false;
    };
  }, [colmenaId, enLinea]);

  if (!locales) return <PantallaCarga texto="Cargando historial…" />;

  const porId = new Map<string, ElementoHistorial>();
  for (const r of locales) {
    porId.set(r.idCliente, {
      idCliente: r.idCliente,
      tipo: r.datos.tipo,
      fechaEvento: r.datos.fechaEvento,
      detalles: detallesDeRegistro(r.datos),
      notas: r.datos.notas ?? null,
      estado: r.estado,
      registradoPor: null,
      enmiendas: 0,
      mensajeError: r.mensajeError,
    });
  }
  for (const r of remotos ?? []) {
    const local = porId.get(r.idCliente);
    porId.set(r.idCliente, {
      idCliente: r.idCliente,
      tipo: r.tipo,
      fechaEvento: r.fechaEvento,
      detalles: local?.detalles ?? detallesDeVista(r),
      notas: r.notas,
      estado: 'SINCRONIZADO',
      registradoPor: r.registradoPor,
      enmiendas: r.enmiendas,
      mensajeError: null,
    });
  }
  const elementos = [...porId.values()].sort((a, b) => b.fechaEvento.localeCompare(a.fechaEvento));

  return (
    <div className="pila">
      {!enLinea ? (
        <p className="texto-suave">Sin conexión: se muestra lo guardado en este dispositivo.</p>
      ) : errorRemoto ? (
        <p className="texto-suave">
          No se pudo consultar el servidor ({errorRemoto}). Se muestra lo guardado aquí.
        </p>
      ) : null}
      {elementos.length === 0 ? (
        <p className="texto-suave">Esta colmena aún no tiene registros.</p>
      ) : (
        <ol className="linea-tiempo">
          {elementos.map((e) => (
            <li key={e.idCliente} className={`linea-tiempo__elemento linea-tiempo__elemento--${e.tipo}`}>
              <div className="linea-tiempo__cabeza">
                <strong>{ETIQUETAS.tipoRegistro[e.tipo]}</strong>
                <span className="texto-suave">{formatearFechaHora(e.fechaEvento)}</span>
              </div>
              <ul className="linea-tiempo__detalles">
                {e.detalles.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
              {e.notas ? <p className="texto-suave">«{e.notas}»</p> : null}
              <div className="fila" style={{ justifyContent: 'space-between' }}>
                <IndicadorEstado estado={e.estado} />
                <span className="texto-suave">
                  {e.registradoPor ?? ''}
                  {e.enmiendas > 0 ? ' · Con corrección' : ''}
                </span>
              </div>
              {e.mensajeError ? <p className="campo__error">{e.mensajeError}</p> : null}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function Colmena() {
  const id = useSearchParams().get('id') ?? '';
  const datos = useLiveQuery(async () => {
    const [colmena, tareas] = await Promise.all([
      bdLocal.colmenas.get(id),
      bdLocal.tareas.where('colmenaId').equals(id).sortBy('fechaObjetivo'),
    ]);
    return { colmena: colmena ?? null, tareas };
  }, [id]);

  if (!datos) return <PantallaCarga />;
  const { colmena, tareas } = datos;

  if (!colmena) {
    return (
      <>
        <Encabezado titulo="Colmena" volverA="/" />
        <main id="contenido" className="contenido">
          <Aviso tipo="error" titulo="No se encontró la colmena">
            <p>Vuelva al inicio y elíjala de la lista.</p>
          </Aviso>
        </main>
      </>
    );
  }

  return (
    <>
      <Encabezado titulo={`Colmena ${colmena.codigo}`} volverA={`/apiario?id=${colmena.apiarioId}`} />
      <main id="contenido" className="contenido">
        <div className="rotulo-colmena">
          <div>
            <p className="texto-suave">{colmena.apiarioNombre}</p>
            <p className="rotulo-colmena__codigo">{colmena.codigo}</p>
          </div>
        </div>

        <nav className="acciones-colmena" aria-label="Nuevo registro">
          <Link href={`/registro/diagnostico?colmena=${colmena.id}`} className="accion-grande">
            <IconoLupa tamano={32} />
            <span>
              Diagnóstico
              <small>Estado de la colonia</small>
            </span>
          </Link>
          <Link
            href={`/registro/cosecha?colmena=${colmena.id}`}
            className="accion-grande accion-grande--secundaria"
          >
            <IconoTarro tamano={32} />
            <span>
              Cosecha
              <small>Miel, polen o propóleo</small>
            </span>
          </Link>
          <Link
            href={`/registro/sanidad?colmena=${colmena.id}`}
            className="accion-grande accion-grande--secundaria"
          >
            <IconoGotero tamano={32} />
            <span>
              Sanidad y nutrición
              <small>Producto aplicado</small>
            </span>
          </Link>
        </nav>

        {tareas.length > 0 ? (
          <section className="pila" aria-labelledby="titulo-tareas">
            <h2 id="titulo-tareas">Qué toca hacerle</h2>
            <ListaTareas tareas={tareas} mostrarLugar={false} />
          </section>
        ) : null}

        <section className="pila" aria-labelledby="titulo-historial">
          <h2 id="titulo-historial">Qué se le ha hecho</h2>
          <Historial colmenaId={colmena.id} />
        </section>
      </main>
    </>
  );
}

export default function PaginaColmena() {
  return (
    <Protegida rol="REGISTRADOR">
      <Suspense fallback={<PantallaCarga />}>
        <Colmena />
      </Suspense>
    </Protegida>
  );
}
