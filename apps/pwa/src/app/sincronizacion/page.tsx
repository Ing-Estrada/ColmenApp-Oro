'use client';

import { ETIQUETAS, ETIQUETAS_CAMPO } from '@colmenapp/shared';
import { useLiveQuery } from 'dexie-react-hooks';
import { type ReactNode, useEffect, useState } from 'react';
import { Esqueleto } from '@/componentes/esqueleto';
import { Aviso, EstadoVacio, IndicadorEstado } from '@/componentes/estado';
import { IconoCheck, IconoSincronizar, TAMANO_ICONO } from '@/componentes/iconos';
import { MarcoCampo } from '@/componentes/marco-campo';
import { Protegida } from '@/componentes/protegida';
import { obtenerTokenAcceso } from '@/lib/api';
import {
  type AltaColmenaLocal,
  type EnmiendaLocal,
  type RegistroLocal,
  bdLocal,
} from '@/lib/bd-local';
import { descargarCatalogo } from '@/lib/catalogo';
import { enviarAhora } from '@/lib/cola-sincronizacion';
import { useEnLinea } from '@/lib/conexion';
import { detallesDeRegistro, formatearFechaHora } from '@/lib/formato';
import { VIBRACION, vibrar } from '@/lib/hapticos';

function ElementoRegistro({
  registro,
  codigo,
  accion,
}: {
  registro: RegistroLocal;
  codigo: string | undefined;
  accion?: ReactNode;
}) {
  return (
    <li className="tarjeta pila pila--compacta">
      <div className="fila fila--extremos">
        <strong>
          {ETIQUETAS.tipoRegistro[registro.datos.tipo]}
          {codigo ? ` · ${codigo}` : ''}
        </strong>
        <span className="texto-suave">{formatearFechaHora(registro.datos.fechaEvento)}</span>
      </div>
      <p className="texto-suave">{detallesDeRegistro(registro.datos).slice(0, 2).join(' · ')}</p>
      <IndicadorEstado estado={registro.estado} />
      {registro.mensajeError && registro.estado === 'REQUIERE_REVISION' ? (
        <p className="campo__error">Por qué: {registro.mensajeError}</p>
      ) : null}
      {accion}
    </li>
  );
}

/** Una corrección en la cola (RF-07). */
function ElementoCorreccion({ enmienda, accion }: { enmienda: EnmiendaLocal; accion?: ReactNode }) {
  const campos = Object.keys(enmienda.datos.correcciones)
    .map((c) => ETIQUETAS_CAMPO[c] ?? c)
    .join(', ');
  return (
    <li className="tarjeta pila pila--compacta">
      <div className="fila fila--extremos">
        <strong>Corrección</strong>
        <span className="texto-suave">{formatearFechaHora(enmienda.datos.capturadoEn)}</span>
      </div>
      <p className="texto-suave">
        {campos} · Motivo: {enmienda.datos.motivo}
      </p>
      <IndicadorEstado estado={enmienda.estado} />
      {enmienda.mensajeError && enmienda.estado === 'REQUIERE_REVISION' ? (
        <p className="campo__error">Por qué: {enmienda.mensajeError}</p>
      ) : null}
      {accion}
    </li>
  );
}

/** Una colmena marcada en campo que aún no confirma el servidor (RF-01). */
function ElementoAlta({ alta, accion }: { alta: AltaColmenaLocal; accion?: ReactNode }) {
  return (
    <li className="tarjeta pila pila--compacta">
      <div className="fila fila--extremos">
        <strong>Colmena nueva · {alta.datos.codigo}</strong>
        <span className="texto-suave">{formatearFechaHora(alta.datos.capturadoEn)}</span>
      </div>
      <p className="texto-suave">{alta.apiarioNombre}</p>
      <IndicadorEstado estado={alta.estado} />
      {alta.mensajeError && alta.estado === 'REQUIERE_REVISION' ? (
        <p className="campo__error">Por qué: {alta.mensajeError}</p>
      ) : null}
      {accion}
    </li>
  );
}

/**
 * «Envíos»: la cola local observable (docs/05). Muestra lo que falta por
 * enviar y lo que el servidor rechazó. No hay opción de borrar: nada se
 * descarta en silencio, y un registro de campo cuesta un viaje al apiario.
 *
 * Es también el equivalente a la «pantalla de conflicto» de la especificación:
 * como los registros son inmutables no hay dos versiones que comparar, pero un
 * registro rechazado muestra su dato local, la causa en lenguaje claro y una
 * decisión explícita (reintentar o dejarlo guardado en el teléfono).
 */
function Sincronizacion() {
  const enLinea = useEnLinea();
  const [mensaje, setMensaje] = useState<{
    tipo: 'exito' | 'error' | 'info';
    texto: string;
  } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [persistente, setPersistente] = useState<boolean | null>(null);

  useEffect(() => {
    void navigator.storage?.persisted?.().then(setPersistente);
  }, []);

  const datos = useLiveQuery(async () => {
    const [registros, enmiendas, altas, colmenas, ultima] = await Promise.all([
      bdLocal.registros.orderBy('creadoEn').reverse().toArray(),
      bdLocal.enmiendas.orderBy('creadoEn').reverse().toArray(),
      bdLocal.altasColmena.orderBy('creadoEn').reverse().toArray(),
      bdLocal.colmenas.toArray(),
      bdLocal.metadatos.get('ultimaDescargaCatalogo'),
    ]);
    const codigos = new Map(colmenas.map((c) => [c.id, c.codigo]));
    return { registros, enmiendas, altas, codigos, ultima: ultima?.valor ?? null };
  }, []);

  const enviar = async () => {
    setOcupado(true);
    setMensaje(null);
    const r = await enviarAhora(obtenerTokenAcceso);
    setOcupado(false);
    if (r.fallo) {
      setMensaje({
        tipo: 'error',
        texto: 'No se pudo conectar con el servidor. Los registros siguen a salvo en el teléfono.',
      });
    } else if (r.enviados === 0 && r.rechazados === 0) {
      setMensaje({
        tipo: 'info',
        texto: navigator.onLine
          ? 'No había registros por enviar, o su sesión necesita renovarse.'
          : 'Sin conexión. Se enviarán solos cuando haya señal.',
      });
    } else {
      vibrar(VIBRACION.guardado);
      setMensaje({
        tipo: r.rechazados ? 'error' : 'exito',
        texto: `${String(r.enviados)} enviados${r.rechazados ? `, ${String(r.rechazados)} requieren revisión` : ''}.`,
      });
    }
  };

  const actualizarCatalogo = async () => {
    setOcupado(true);
    setMensaje(null);
    try {
      await descargarCatalogo();
      setMensaje({
        tipo: 'exito',
        texto: 'Catálogo de apiarios, colmenas y actividades actualizado.',
      });
    } catch {
      setMensaje({ tipo: 'error', texto: 'No se pudo descargar el catálogo. Revise la conexión.' });
    } finally {
      setOcupado(false);
    }
  };

  const reintentar = (idCliente: string) =>
    bdLocal.registros.update(idCliente, {
      estado: 'PENDIENTE',
      intentos: 0,
      reintentarEn: Date.now(),
    });

  const reintentarCorreccion = (idCliente: string) =>
    bdLocal.enmiendas.update(idCliente, {
      estado: 'PENDIENTE',
      intentos: 0,
      reintentarEn: Date.now(),
    });

  const reintentarAlta = (idCliente: string) =>
    bdLocal.altasColmena.update(idCliente, {
      estado: 'PENDIENTE',
      intentos: 0,
      reintentarEn: Date.now(),
    });

  const porEnviar =
    datos?.registros.filter((r) => r.estado === 'PENDIENTE' || r.estado === 'ENVIANDO') ?? [];
  const revision = datos?.registros.filter((r) => r.estado === 'REQUIERE_REVISION') ?? [];
  const sincronizados = datos?.registros.filter((r) => r.estado === 'SINCRONIZADO') ?? [];
  const correccionesPorEnviar =
    datos?.enmiendas.filter((e) => e.estado === 'PENDIENTE' || e.estado === 'ENVIANDO') ?? [];
  const correccionesRevision =
    datos?.enmiendas.filter((e) => e.estado === 'REQUIERE_REVISION') ?? [];
  const altasPorEnviar =
    datos?.altas.filter((a) => a.estado === 'PENDIENTE' || a.estado === 'ENVIANDO') ?? [];
  const altasRevision = datos?.altas.filter((a) => a.estado === 'REQUIERE_REVISION') ?? [];
  const totalPendientes = porEnviar.length + correccionesPorEnviar.length + altasPorEnviar.length;
  const totalRevision = revision.length + correccionesRevision.length + altasRevision.length;

  return (
    <MarcoCampo
      titulo="Envíos"
      migas={[{ etiqueta: 'Envíos' }]}
      navegacion
      listo={datos !== undefined}
      accionFija={
        <div className="barra-accion__fila barra-accion__fila--pares">
          <button
            type="button"
            className="boton boton--primario"
            onClick={() => void enviar()}
            disabled={ocupado || !enLinea || totalPendientes + totalRevision === 0}
          >
            <IconoSincronizar />
            {ocupado ? 'Enviando…' : 'Enviar ahora'}
          </button>
          <button
            type="button"
            className="boton boton--secundario"
            onClick={() => void actualizarCatalogo()}
            disabled={ocupado || !enLinea}
          >
            Catálogo
          </button>
        </div>
      }
    >
      {!datos ? (
        <Esqueleto forma="lista" />
      ) : (
        <>
          <div className="resumen-cifras" aria-live="polite">
            <div className="cifra">
              <div className="cifra__valor">{totalPendientes}</div>
              <IndicadorEstado estado="PENDIENTE" />
            </div>
            <div className="cifra">
              <div className="cifra__valor">{totalRevision}</div>
              <IndicadorEstado estado="REQUIERE_REVISION" />
            </div>
            <div className="cifra">
              <div className="cifra__valor">{sincronizados.length}</div>
              <IndicadorEstado estado="SINCRONIZADO" />
            </div>
          </div>

          {persistente === false ? (
            <Aviso tipo="advertencia" titulo="Almacenamiento no protegido">
              <p>
                El navegador podría borrar datos si se queda sin espacio. Instale la aplicación en
                la pantalla de inicio para protegerlos, y envíe a diario.
              </p>
            </Aviso>
          ) : null}

          {mensaje ? (
            <div role="status">
              <Aviso tipo={mensaje.tipo}>
                <p>{mensaje.texto}</p>
              </Aviso>
            </div>
          ) : null}

          {totalRevision > 0 ? (
            <section className="pila" aria-labelledby="titulo-revision">
              <h2 id="titulo-revision">Requieren revisión</h2>
              <p className="texto-suave">
                El servidor no aceptó estos registros. Siguen guardados aquí y no se borran: lea la
                causa, y reintente cuando el problema se haya resuelto o avise al administrador.
              </p>
              <ul className="lista-sin-estilo">
                {altasRevision.map((a) => (
                  <ElementoAlta
                    key={a.idCliente}
                    alta={a}
                    accion={
                      <button
                        type="button"
                        className="boton"
                        onClick={() => void reintentarAlta(a.idCliente)}
                      >
                        Reintentar el envío
                      </button>
                    }
                  />
                ))}
                {revision.map((r) => (
                  <ElementoRegistro
                    key={r.idCliente}
                    registro={r}
                    codigo={datos.codigos.get(r.datos.colmenaId)}
                    accion={
                      <button
                        type="button"
                        className="boton"
                        onClick={() => void reintentar(r.idCliente)}
                      >
                        Reintentar el envío
                      </button>
                    }
                  />
                ))}
                {correccionesRevision.map((e) => (
                  <ElementoCorreccion
                    key={e.idCliente}
                    enmienda={e}
                    accion={
                      <button
                        type="button"
                        className="boton"
                        onClick={() => void reintentarCorreccion(e.idCliente)}
                      >
                        Reintentar el envío
                      </button>
                    }
                  />
                ))}
              </ul>
            </section>
          ) : null}

          <section className="pila" aria-labelledby="titulo-pendientes">
            <h2 id="titulo-pendientes">Por enviar</h2>
            {totalPendientes === 0 ? (
              <EstadoVacio
                icono={<IconoCheck tamano={TAMANO_ICONO.xl} />}
                titulo="No hay registros pendientes"
              >
                <p>Todo lo guardado en este teléfono ya llegó al servidor.</p>
              </EstadoVacio>
            ) : (
              <ul className="lista-sin-estilo">
                {altasPorEnviar.map((a) => (
                  <ElementoAlta key={a.idCliente} alta={a} />
                ))}
                {porEnviar.map((r) => (
                  <ElementoRegistro
                    key={r.idCliente}
                    registro={r}
                    codigo={datos.codigos.get(r.datos.colmenaId)}
                  />
                ))}
                {correccionesPorEnviar.map((e) => (
                  <ElementoCorreccion key={e.idCliente} enmienda={e} />
                ))}
              </ul>
            )}
          </section>

          <p className="texto-suave">
            {datos.ultima
              ? `Catálogo actualizado: ${formatearFechaHora(datos.ultima)}`
              : 'El catálogo aún no se ha descargado.'}
            <br />
            Los registros enviados se conservan 90 días en el teléfono.
          </p>
        </>
      )}
    </MarcoCampo>
  );
}

export default function PaginaSincronizacion() {
  return (
    <Protegida rol="REGISTRADOR">
      <Sincronizacion />
    </Protegida>
  );
}
