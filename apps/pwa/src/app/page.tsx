'use client';

import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { BuscarColmena } from '@/componentes/buscar-colmena';
import { EnlaceCampo } from '@/componentes/enlace-campo';
import { Esqueleto } from '@/componentes/esqueleto';
import { Aviso, EstadoVacio } from '@/componentes/estado';
import { IconoColmena, IconoFlecha, IconoPortapapeles, TAMANO_ICONO } from '@/componentes/iconos';
import { MarcoCampo } from '@/componentes/marco-campo';
import { Protegida } from '@/componentes/protegida';
import { bdLocal } from '@/lib/bd-local';
import { NOMBRE_TAREA, RUTA_TAREA, borradorReciente, tieneDatos } from '@/lib/borradores';
import { DIAS_CADUCIDAD_CATALOGO, descargarCatalogo } from '@/lib/catalogo';
import { useEnLinea } from '@/lib/conexion';
import { formatearFechaHora } from '@/lib/formato';
import { TOTAL_PASOS, primerPasoPendiente, type ValoresInspeccion } from '@/lib/inspeccion';
import { useSesion } from '@/lib/sesion';

/**
 * Inicio de campo (sección «Apiarios»). Si hay un registro a medio hacer, lo
 * primero es ofrecer continuarlo (especificación §1, «reanudación
 * explícita»), arriba y fijo en el pie, antes que cualquier otra acción.
 */
function Inicio() {
  const { usuario } = useSesion();
  const enLinea = useEnLinea();
  const [descargando, setDescargando] = useState(false);
  const [errorCatalogo, setErrorCatalogo] = useState<string | null>(null);

  const datos = useLiveQuery(async () => {
    const [apiarios, colmenas, tareas, ultima, borrador] = await Promise.all([
      bdLocal.apiarios.orderBy('nombre').toArray(),
      bdLocal.colmenas.toArray(),
      bdLocal.tareas.toArray(),
      bdLocal.metadatos.get('ultimaDescargaCatalogo'),
      borradorReciente(),
    ]);
    const colmenaBorrador = borrador ? await bdLocal.colmenas.get(borrador.colmenaId) : undefined;
    return {
      apiarios,
      colmenas,
      tareas,
      ultima: ultima?.valor ?? null,
      borrador:
        borrador && colmenaBorrador && tieneDatos(borrador.valores)
          ? { borrador, colmena: colmenaBorrador }
          : null,
    };
  }, []);

  const actualizar = async () => {
    setDescargando(true);
    setErrorCatalogo(null);
    try {
      await descargarCatalogo();
    } catch {
      setErrorCatalogo('No se pudo descargar el catálogo. Revise la señal e intente de nuevo.');
    } finally {
      setDescargando(false);
    }
  };

  const diasCatalogo = datos?.ultima
    ? (Date.now() - new Date(datos.ultima).getTime()) / 86_400_000
    : null;

  const reanudar = datos?.borrador
    ? (() => {
        const { borrador, colmena } = datos.borrador;
        const esInspeccion = borrador.tipo === 'DIAGNOSTICO';
        const paso = esInspeccion
          ? primerPasoPendiente(borrador.valores as ValoresInspeccion)
          : null;
        return {
          href: `${RUTA_TAREA[borrador.tipo]}?colmena=${colmena.id}${paso ? `&paso=${String(paso)}` : ''}`,
          texto: `Continuar ${NOMBRE_TAREA[borrador.tipo]} de`,
          codigo: colmena.codigo,
          detalle: `${colmena.apiarioNombre}${paso ? ` · paso ${String(paso)} de ${String(TOTAL_PASOS)}` : ''} · guardado ${formatearFechaHora(borrador.actualizadoEn)}`,
        };
      })()
    : null;

  return (
    <MarcoCampo
      titulo="Apiarios"
      migas={[{ etiqueta: 'Apiarios' }]}
      navegacion
      listo={datos !== undefined}
      accionFija={
        reanudar ? (
          <EnlaceCampo href={reanudar.href} className="boton boton--primario">
            <span>
              {reanudar.texto} <span className="sin-salto">{reanudar.codigo}</span>
            </span>
            <IconoFlecha />
          </EnlaceCampo>
        ) : datos?.colmenas.length ? (
          <BuscarColmena />
        ) : undefined
      }
    >
      {!datos ? (
        <Esqueleto forma="lista" />
      ) : (
        <>
          {reanudar ? (
            <EnlaceCampo href={reanudar.href} className="tarjeta-enlace reanudar">
              <span className="tarjeta-enlace__cuerpo">
                <span className="tarjeta-enlace__titulo">
                  {reanudar.texto} <span className="sin-salto">{reanudar.codigo}</span>
                </span>
                <span className="texto-suave">{reanudar.detalle}</span>
              </span>
              <IconoFlecha className="flecha" tamano={TAMANO_ICONO.l} />
            </EnlaceCampo>
          ) : null}

          <div className="pila pila--compacta">
            <h2>Hola, {usuario?.nombreCompleto}</h2>
            <p className="texto-suave">¿Qué apiario visita hoy?</p>
          </div>

          {datos.apiarios.length === 0 ? (
            <EstadoVacio
              icono={<IconoColmena tamano={TAMANO_ICONO.xl} />}
              titulo="Aún no hay apiarios en este teléfono"
              accion={
                <button
                  type="button"
                  className="boton boton--secundario"
                  onClick={() => void actualizar()}
                  disabled={!enLinea || descargando}
                >
                  {descargando ? 'Descargando…' : 'Descargar el catálogo'}
                </button>
              }
            >
              <p>
                {enLinea
                  ? 'Descargue el catálogo de apiarios y colmenas; después podrá registrar sin señal.'
                  : 'Conéctese a internet para descargar el catálogo; después podrá registrar sin señal.'}
              </p>
            </EstadoVacio>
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

          {errorCatalogo ? (
            <Aviso tipo="error" rol="alert">
              <p>{errorCatalogo}</p>
            </Aviso>
          ) : null}

          <ul className="lista-sin-estilo">
            {datos.apiarios.map((a) => {
              const colmenas = datos.colmenas.filter((c) => c.apiarioId === a.id).length;
              const tareas = datos.tareas.filter((t) => t.apiarioId === a.id).length;
              return (
                <li key={a.id}>
                  <EnlaceCampo href={`/apiario?id=${a.id}`} className="tarjeta-enlace">
                    <span className="tarjeta-enlace__cuerpo">
                      <span className="tarjeta-enlace__titulo">{a.nombre}</span>
                      <span className="texto-suave">
                        {a.vereda ? `Vereda ${a.vereda} · ` : ''}
                        {colmenas} colmenas
                      </span>
                      {tareas > 0 ? (
                        <span className="estado estado--pendiente">
                          <IconoPortapapeles tamano={TAMANO_ICONO.s} />
                          {tareas} {tareas === 1 ? 'actividad pendiente' : 'actividades pendientes'}
                        </span>
                      ) : null}
                    </span>
                    <IconoFlecha className="flecha" tamano={TAMANO_ICONO.l} />
                  </EnlaceCampo>
                </li>
              );
            })}
          </ul>

          {datos.ultima ? (
            <p className="texto-suave">Catálogo actualizado: {formatearFechaHora(datos.ultima)}</p>
          ) : null}
        </>
      )}
    </MarcoCampo>
  );
}

export default function PaginaInicio() {
  return (
    <Protegida rol="REGISTRADOR">
      <Inicio />
    </Protegida>
  );
}
