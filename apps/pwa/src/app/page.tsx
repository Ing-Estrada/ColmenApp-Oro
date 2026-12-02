'use client';

import { useLiveQuery } from 'dexie-react-hooks';
import Link from 'next/link';
import { useState } from 'react';
import { Encabezado } from '@/componentes/encabezado';
import { Aviso, PantallaCarga } from '@/componentes/estado';
import { IconoFlecha, IconoPortapapeles, IconoSalir, IconoSincronizar } from '@/componentes/iconos';
import { Protegida } from '@/componentes/protegida';
import { bdLocal, contarCola } from '@/lib/bd-local';
import { DIAS_CADUCIDAD_CATALOGO } from '@/lib/catalogo';
import { formatearFechaHora } from '@/lib/formato';
import { useSesion } from '@/lib/sesion';

function Inicio() {
  const { usuario, cerrarSesion } = useSesion();
  const [confirmarSalida, setConfirmarSalida] = useState(false);

  const datos = useLiveQuery(async () => {
    const [apiarios, colmenas, tareas, ultima, cola] = await Promise.all([
      bdLocal.apiarios.orderBy('nombre').toArray(),
      bdLocal.colmenas.toArray(),
      bdLocal.tareas.toArray(),
      bdLocal.metadatos.get('ultimaDescargaCatalogo'),
      contarCola(),
    ]);
    return {
      apiarios,
      colmenas,
      tareas,
      ultima: ultima?.valor ?? null,
      porEnviar: cola.porEnviar + cola.revision,
    };
  }, []);

  if (!datos) return <PantallaCarga />;

  const diasCatalogo = datos.ultima
    ? (Date.now() - new Date(datos.ultima).getTime()) / 86_400_000
    : null;

  return (
    <>
      <Encabezado titulo="ColmenApp Oro" />
      <main id="contenido" className="contenido">
        <div className="pila" style={{ gap: 4 }}>
          <h2>Hola, {usuario?.nombreCompleto}</h2>
          <p className="texto-suave">¿Qué apiario visita hoy?</p>
        </div>

        {datos.apiarios.length === 0 ? (
          <Aviso tipo="advertencia" titulo="Aún no hay apiarios en este dispositivo">
            <p>
              Conéctese a internet: el catálogo de apiarios y colmenas se descarga solo. Luego
              podrá registrar sin señal.
            </p>
          </Aviso>
        ) : diasCatalogo !== null && diasCatalogo > DIAS_CADUCIDAD_CATALOGO ? (
          // Advertir sin bloquear: registrar contra un catálogo viejo es mejor
          // que no registrar (docs/05, sección 7).
          <Aviso tipo="advertencia" titulo="El catálogo puede estar desactualizado">
            <p>
              Se descargó hace {Math.floor(diasCatalogo)} días. Puede registrar igual; se
              actualizará cuando haya señal.
            </p>
          </Aviso>
        ) : null}

        <ul className="lista-sin-estilo">
          {datos.apiarios.map((a) => {
            const colmenas = datos.colmenas.filter((c) => c.apiarioId === a.id).length;
            const tareas = datos.tareas.filter((t) => t.apiarioId === a.id).length;
            return (
              <li key={a.id}>
                <Link href={`/apiario?id=${a.id}`} className="tarjeta-enlace">
                  <span className="tarjeta-enlace__cuerpo">
                    <span className="tarjeta-enlace__titulo">{a.nombre}</span>
                    <span className="texto-suave">
                      {a.vereda ? `Vereda ${a.vereda} · ` : ''}
                      {colmenas} colmenas
                    </span>
                    {tareas > 0 ? (
                      <span className="estado estado--pendiente">
                        <IconoPortapapeles tamano={20} />
                        {tareas} {tareas === 1 ? 'actividad pendiente' : 'actividades pendientes'}
                      </span>
                    ) : null}
                  </span>
                  <IconoFlecha className="flecha" tamano={32} />
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="botonera">
          <Link href="/tareas" className="boton boton--secundario">
            <IconoPortapapeles />
            Actividades pendientes ({datos.tareas.length})
          </Link>
          <Link href="/sincronizacion" className="boton boton--secundario">
            <IconoSincronizar />
            Estado de envío
            {datos.porEnviar > 0 ? ` (${String(datos.porEnviar)} por enviar)` : ''}
          </Link>
        </div>

        {datos.ultima ? (
          <p className="texto-suave">
            Catálogo actualizado: {formatearFechaHora(datos.ultima)}
          </p>
        ) : null}

        <section className="pila" aria-label="Sesión">
          {confirmarSalida ? (
            <Aviso tipo="advertencia" titulo="¿Cerrar sesión en este dispositivo?">
              {datos.porEnviar > 0 ? (
                <p>
                  Hay {datos.porEnviar} registros sin enviar. No se borran: se enviarán cuando
                  alguien vuelva a ingresar en este dispositivo.
                </p>
              ) : (
                <p>Para volver a registrar necesitará su usuario y contraseña.</p>
              )}
              <div className="fila" style={{ marginTop: 8 }}>
                <button type="button" className="boton boton--peligro" onClick={() => void cerrarSesion()}>
                  Sí, cerrar sesión
                </button>
                <button type="button" className="boton" onClick={() => setConfirmarSalida(false)}>
                  Cancelar
                </button>
              </div>
            </Aviso>
          ) : (
            <div className="botonera">
              <Link href="/cuenta" className="boton">
                Mi cuenta y contraseña
              </Link>
              <button type="button" className="boton" onClick={() => setConfirmarSalida(true)}>
                <IconoSalir />
                Cerrar sesión
              </button>
            </div>
          )}
        </section>
      </main>
    </>
  );
}

export default function PaginaInicio() {
  return (
    <Protegida rol="REGISTRADOR">
      <Inicio />
    </Protegida>
  );
}
