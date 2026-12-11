'use client';

import {
  ETIQUETAS,
  type Pagina,
  type RegistroVista,
  describirCambio,
  evaluarVentanaCorreccion,
} from '@colmenapp/shared';
import { useLiveQuery } from 'dexie-react-hooks';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { EnlaceCampo } from '@/componentes/enlace-campo';
import { Esqueleto } from '@/componentes/esqueleto';
import { EstadoError, EstadoVacio, IndicadorEstado } from '@/componentes/estado';
import { HojaInferior } from '@/componentes/hoja-inferior';
import {
  IconoFlecha,
  IconoGotero,
  IconoLupa,
  IconoMas,
  IconoTarro,
  TAMANO_ICONO,
} from '@/componentes/iconos';
import { MarcoCampo } from '@/componentes/marco-campo';
import { Protegida } from '@/componentes/protegida';
import { ListaTareas } from '@/componentes/tareas';
import { ErrorApi, apiJson, consulta } from '@/lib/api';
import { bdLocal } from '@/lib/bd-local';
import { useEnLinea } from '@/lib/conexion';
import { historial } from '@/lib/correcciones';
import { detallesDeValores, formatearFechaHora } from '@/lib/formato';
import { TOTAL_PASOS, primerPasoPendiente, type ValoresInspeccion } from '@/lib/inspeccion';
import { useSesion } from '@/lib/sesion';

/**
 * Línea de tiempo de la colmena (RF-09): «qué le hice». Une lo guardado en el
 * dispositivo —con su estado de envío— y, si hay red, lo que ya está en el
 * servidor, incluido lo registrado desde otros dispositivos. Cada registro
 * muestra su valor vigente y, si fue corregido, qué cambió y por qué (RF-07).
 */
function Historial({ colmenaId, inspeccionar }: { colmenaId: string; inspeccionar: string }) {
  const enLinea = useEnLinea();
  const { usuario } = useSesion();
  const [remotos, setRemotos] = useState<RegistroVista[] | null>(null);
  const [errorRemoto, setErrorRemoto] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);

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
        if (vigente)
          setErrorRemoto(e instanceof ErrorApi ? e.message : 'No se pudo consultar el servidor.');
      });
    return () => {
      vigente = false;
    };
  }, [colmenaId, enLinea, intento]);

  if (!locales) return <Esqueleto forma="linea-tiempo" texto="Cargando el historial…" />;

  const elementos = historial(locales.registros, remotos, locales.enmiendas, usuario?.id ?? null);

  // RF-07: solo se ofrece corregir lo anotado hoy (misma visita).
  const hoy = new Date();

  return (
    <div className="pila">
      {!enLinea ? (
        <p className="texto-suave">Sin conexión: se muestra lo guardado en este teléfono.</p>
      ) : errorRemoto ? (
        <EstadoError
          titulo="No se pudo traer el historial del servidor"
          causa={`${errorRemoto} Abajo está lo guardado en este teléfono.`}
          alReintentar={() => setIntento((n) => n + 1)}
        />
      ) : null}
      {elementos.length === 0 ? (
        <EstadoVacio
          icono={<IconoLupa tamano={TAMANO_ICONO.xl} />}
          titulo="Aún no hay inspecciones en esta colmena"
          accion={
            <EnlaceCampo href={inspeccionar} className="boton boton--secundario">
              Registrar la primera
            </EnlaceCampo>
          }
        />
      ) : (
        <ol className="linea-tiempo">
          {elementos.map((e) => (
            <li
              key={e.idCliente}
              className={`linea-tiempo__elemento linea-tiempo__elemento--${e.tipo}`}
            >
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
              <div className="fila fila--extremos">
                <IndicadorEstado estado={e.estado} />
                <span className="texto-suave">{e.registradoPor ?? ''}</span>
              </div>
              {e.mensajeError ? <p className="campo__error">{e.mensajeError}</p> : null}
              {e.propio &&
              e.estado !== 'REQUIERE_REVISION' &&
              evaluarVentanaCorreccion({ fechaEventoOriginal: e.fechaEvento, capturadaEn: hoy })
                .permitida ? (
                <EnlaceCampo
                  href={`/registro/correccion?registro=${e.idCliente}&colmena=${colmenaId}`}
                  className="boton boton--secundario"
                >
                  Corregir este registro
                </EnlaceCampo>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** «Otro registro»: cosecha y sanidad, menos frecuentes que la inspección. */
function OtroRegistro({ colmenaId, codigo }: { colmenaId: string; codigo: string }) {
  const [abierta, setAbierta] = useState(false);
  return (
    <>
      <button type="button" className="boton boton--secundario" onClick={() => setAbierta(true)}>
        <IconoMas />
        Otro
      </button>
      <HojaInferior
        abierta={abierta}
        titulo={`Otro registro en ${codigo}`}
        alCerrar={() => setAbierta(false)}
      >
        <EnlaceCampo
          href={`/registro/cosecha?colmena=${colmenaId}`}
          className="accion-grande"
          onClick={() => setAbierta(false)}
        >
          <IconoTarro tamano={TAMANO_ICONO.l} />
          <span>
            Cosecha
            <small>Miel, polen o propóleo</small>
          </span>
        </EnlaceCampo>
        <EnlaceCampo
          href={`/registro/sanidad?colmena=${colmenaId}`}
          className="accion-grande"
          onClick={() => setAbierta(false)}
        >
          <IconoGotero tamano={TAMANO_ICONO.l} />
          <span>
            Sanidad y nutrición
            <small>Producto aplicado</small>
          </span>
        </EnlaceCampo>
      </HojaInferior>
    </>
  );
}

function Colmena() {
  const id = useSearchParams().get('id') ?? '';
  const datos = useLiveQuery(async () => {
    const [colmena, tareas, borradores] = await Promise.all([
      bdLocal.colmenas.get(id),
      bdLocal.tareas.where('colmenaId').equals(id).sortBy('fechaObjetivo'),
      bdLocal.borradores.where('colmenaId').equals(id).toArray(),
    ]);
    return {
      colmena: colmena ?? null,
      tareas,
      inspeccion: borradores.find((b) => b.tipo === 'DIAGNOSTICO') ?? null,
    };
  }, [id]);

  if (datos && !datos.colmena) {
    return (
      <MarcoCampo
        titulo="Colmena"
        migas={[{ etiqueta: 'Apiarios', href: '/' }, { etiqueta: 'Colmena' }]}
        navegacion
      >
        <EstadoError
          titulo="No se encontró la colmena"
          causa="No está en el catálogo de este teléfono. Vuelva a Apiarios y elíjala de la lista."
        />
      </MarcoCampo>
    );
  }

  const colmena = datos?.colmena;
  const codigo = colmena?.codigo ?? '';
  const paso = datos?.inspeccion
    ? primerPasoPendiente(datos.inspeccion.valores as ValoresInspeccion)
    : null;
  const inspeccionar = `/registro/diagnostico?colmena=${id}${paso ? `&paso=${String(paso)}` : ''}`;

  return (
    <MarcoCampo
      titulo={colmena ? `Colmena ${codigo}` : 'Colmena'}
      migas={[
        { etiqueta: 'Apiarios', href: '/' },
        ...(colmena
          ? [{ etiqueta: colmena.apiarioNombre, href: `/apiario?id=${colmena.apiarioId}` }]
          : []),
        { etiqueta: colmena ? codigo : 'Colmena' },
      ]}
      {...(colmena ? { identidad: { codigo, apiario: colmena.apiarioNombre } } : {})}
      navegacion
      listo={datos !== undefined}
      {...(colmena
        ? {
            accionFija: (
              <div className="barra-accion__fila barra-accion__fila--pares">
                <EnlaceCampo href={inspeccionar} className="boton boton--primario">
                  {paso
                    ? `Continuar inspección (${String(paso)}/${String(TOTAL_PASOS)})`
                    : 'Inspeccionar'}
                  <IconoFlecha />
                </EnlaceCampo>
                <OtroRegistro colmenaId={id} codigo={codigo} />
              </div>
            ),
          }
        : {})}
    >
      {!colmena ? (
        <Esqueleto forma="linea-tiempo" />
      ) : (
        <>
          {datos.tareas.length > 0 ? (
            <section className="pila" aria-labelledby="titulo-tareas">
              <h2 id="titulo-tareas">Qué toca hacerle</h2>
              <ListaTareas tareas={datos.tareas} mostrarLugar={false} />
            </section>
          ) : null}

          <section className="pila" aria-labelledby="titulo-historial">
            <h2 id="titulo-historial">Qué se le ha hecho</h2>
            <Historial colmenaId={colmena.id} inspeccionar={inspeccionar} />
          </section>
        </>
      )}
    </MarcoCampo>
  );
}

export default function PaginaColmena() {
  return (
    <Protegida rol="REGISTRADOR">
      <Suspense fallback={null}>
        <Colmena />
      </Suspense>
    </Protegida>
  );
}
