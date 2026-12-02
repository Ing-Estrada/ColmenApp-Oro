'use client';

import { ETIQUETAS, type Pagina, type RegistroVista, describirCambio } from '@colmenapp/shared';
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
import { historial } from '@/lib/correcciones';
import { detallesDeValores, formatearFechaHora } from '@/lib/formato';
import { useSesion } from '@/lib/sesion';

/**
 * Línea de tiempo de la colmena (RF-09): «qué le hice». Une lo guardado en el
 * dispositivo —con su estado de envío— y, si hay red, lo que ya está en el
 * servidor, incluido lo registrado desde otros dispositivos. Cada registro
 * muestra su valor vigente y, si fue corregido, qué cambió y por qué (RF-07).
 */
function Historial({ colmenaId }: { colmenaId: string }) {
  const enLinea = useEnLinea();
  const { usuario } = useSesion();
  const [remotos, setRemotos] = useState<RegistroVista[] | null>(null);
  const [errorRemoto, setErrorRemoto] = useState<string | null>(null);

  const locales = useLiveQuery(async () => {
    const registros = await bdLocal.registros
      .filter((r) => r.datos.colmenaId === colmenaId)
      .toArray();
    const enmiendas = await bdLocal.enmiendas.toArray();
    return { registros, enmiendas };
  }, [colmenaId]);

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

  const elementos = historial(
    locales.registros,
    remotos,
    locales.enmiendas,
    usuario?.id ?? null,
  );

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
                {detallesDeValores(e.valores).map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
              {e.valores.notas ? <p className="texto-suave">«{e.valores.notas}»</p> : null}
              {e.correcciones.length > 0 ? (
                <div className="correcciones">
                  <span className="insignia">
                    {e.correcciones.length === 1
                      ? 'Corregido'
                      : `Corregido ${String(e.correcciones.length)} veces`}
                  </span>
                  <ul className="lista-sin-estilo">
                    {e.correcciones.map((c) => (
                      <li key={c.idCliente} className="correcciones__elemento">
                        {c.cambios.map((cambio) => (
                          <span key={cambio.campo} className="correcciones__cambio">
                            {describirCambio(cambio)}
                          </span>
                        ))}
                        <span className="texto-suave">
                          Motivo: {c.motivo} · {formatearFechaHora(c.creadoEn)}
                        </span>
                        {c.estado !== 'SINCRONIZADO' ? <IndicadorEstado estado={c.estado} /> : null}
                        {c.mensajeError && c.estado === 'REQUIERE_REVISION' ? (
                          <span className="campo__error">{c.mensajeError}</span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              <div className="fila" style={{ justifyContent: 'space-between' }}>
                <IndicadorEstado estado={e.estado} />
                <span className="texto-suave">{e.registradoPor ?? ''}</span>
              </div>
              {e.mensajeError ? <p className="campo__error">{e.mensajeError}</p> : null}
              {e.propio && e.estado !== 'REQUIERE_REVISION' ? (
                <Link
                  href={`/registro/correccion?registro=${e.idCliente}&colmena=${colmenaId}`}
                  className="boton boton--secundario"
                >
                  Corregir este registro
                </Link>
              ) : null}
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
