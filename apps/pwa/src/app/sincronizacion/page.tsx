'use client';

import { ETIQUETAS, ETIQUETAS_CAMPO } from '@colmenapp/shared';
import { useLiveQuery } from 'dexie-react-hooks';
import { type ReactNode, useEffect, useState } from 'react';
import { Encabezado, useEnLinea } from '@/componentes/encabezado';
import { Aviso, IndicadorEstado, PantallaCarga } from '@/componentes/estado';
import { IconoSincronizar } from '@/componentes/iconos';
import { Protegida } from '@/componentes/protegida';
import { obtenerTokenAcceso } from '@/lib/api';
import { type EnmiendaLocal, type RegistroLocal, bdLocal } from '@/lib/bd-local';
import { descargarCatalogo } from '@/lib/catalogo';
import { sincronizar } from '@/lib/cola-sincronizacion';
import { detallesDeRegistro, formatearFechaHora } from '@/lib/formato';

function Elemento({ registro, accion }: { registro: RegistroLocal; accion?: ReactNode }) {
  return (
    <li className="tarjeta pila" style={{ gap: 6 }}>
      <div className="fila" style={{ justifyContent: 'space-between' }}>
        <strong>{ETIQUETAS.tipoRegistro[registro.datos.tipo]}</strong>
        <span className="texto-suave">{formatearFechaHora(registro.datos.fechaEvento)}</span>
      </div>
      <p className="texto-suave">{detallesDeRegistro(registro.datos).slice(0, 2).join(' · ')}</p>
      <IndicadorEstado estado={registro.estado} />
      {registro.mensajeError && registro.estado === 'REQUIERE_REVISION' ? (
        <p className="campo__error">{registro.mensajeError}</p>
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
    <li className="tarjeta pila" style={{ gap: 6 }}>
      <div className="fila" style={{ justifyContent: 'space-between' }}>
        <strong>Corrección</strong>
        <span className="texto-suave">{formatearFechaHora(enmienda.datos.capturadoEn)}</span>
      </div>
      <p className="texto-suave">
        {campos} · Motivo: {enmienda.datos.motivo}
      </p>
      <IndicadorEstado estado={enmienda.estado} />
      {enmienda.mensajeError && enmienda.estado === 'REQUIERE_REVISION' ? (
        <p className="campo__error">{enmienda.mensajeError}</p>
      ) : null}
      {accion}
    </li>
  );
}

/**
 * Estado de la cola local (docs/05). Muestra lo que falta por enviar y lo que
 * el servidor rechazó. No existe opción de borrar: nada se descarta en
 * silencio, y un registro de campo cuesta un desplazamiento al apiario.
 */
function Sincronizacion() {
  const enLinea = useEnLinea();
  const [mensaje, setMensaje] = useState<{ tipo: 'exito' | 'error' | 'info'; texto: string } | null>(
    null,
  );
  const [ocupado, setOcupado] = useState(false);
  const [persistente, setPersistente] = useState<boolean | null>(null);

  useEffect(() => {
    void navigator.storage?.persisted?.().then(setPersistente);
  }, []);

  const datos = useLiveQuery(async () => {
    const [registros, enmiendas, ultima] = await Promise.all([
      bdLocal.registros.orderBy('creadoEn').reverse().toArray(),
      bdLocal.enmiendas.orderBy('creadoEn').reverse().toArray(),
      bdLocal.metadatos.get('ultimaDescargaCatalogo'),
    ]);
    return { registros, enmiendas, ultima: ultima?.valor ?? null };
  }, []);

  if (!datos) return <PantallaCarga />;

  const porEnviar = datos.registros.filter((r) => r.estado === 'PENDIENTE' || r.estado === 'ENVIANDO');
  const revision = datos.registros.filter((r) => r.estado === 'REQUIERE_REVISION');
  const sincronizados = datos.registros.filter((r) => r.estado === 'SINCRONIZADO');
  const correccionesPorEnviar = datos.enmiendas.filter(
    (e) => e.estado === 'PENDIENTE' || e.estado === 'ENVIANDO',
  );
  const correccionesRevision = datos.enmiendas.filter((e) => e.estado === 'REQUIERE_REVISION');

  const enviarAhora = async () => {
    setOcupado(true);
    setMensaje(null);
    // Los pendientes en espera de reintento se adelantan: el usuario pidió enviar ya.
    await bdLocal.registros
      .where('estado')
      .equals('PENDIENTE')
      .modify((r) => {
        r.reintentarEn = Date.now();
      });
    await bdLocal.enmiendas
      .where('estado')
      .equals('PENDIENTE')
      .modify((e) => {
        e.reintentarEn = Date.now();
      });

    let enviados = 0;
    let rechazados = 0;
    let fallo = false;
    // Cada llamada envía un lote; se repite hasta vaciar la cola o fallar la red.
    for (let vuelta = 0; vuelta < 20; vuelta += 1) {
      const r = await sincronizar(obtenerTokenAcceso);
      enviados += r.aceptados + r.duplicados;
      rechazados += r.rechazados;
      if (r.fallidosPorRed > 0) fallo = true;
      if (r.intentados === 0 || r.fallidosPorRed > 0) break;
    }
    setOcupado(false);

    if (fallo) {
      setMensaje({
        tipo: 'error',
        texto: 'No se pudo conectar con el servidor. Los registros siguen a salvo en el dispositivo.',
      });
    } else if (enviados === 0 && rechazados === 0) {
      setMensaje({
        tipo: 'info',
        texto: navigator.onLine
          ? 'No había registros por enviar, o su sesión necesita renovarse.'
          : 'Sin conexión. Se enviarán solos cuando haya señal.',
      });
    } else {
      setMensaje({
        tipo: rechazados ? 'error' : 'exito',
        texto: `${String(enviados)} enviados${rechazados ? `, ${String(rechazados)} requieren revisión` : ''}.`,
      });
    }
  };

  const actualizarCatalogo = async () => {
    setOcupado(true);
    setMensaje(null);
    try {
      await descargarCatalogo();
      setMensaje({ tipo: 'exito', texto: 'Catálogo de apiarios, colmenas y actividades actualizado.' });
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

  return (
    <>
      <Encabezado titulo="Estado de envío" volverA="/" />
      <main id="contenido" className="contenido">
        <div className="resumen-cifras">
          <div className="cifra">
            <div className="cifra__valor">{porEnviar.length + correccionesPorEnviar.length}</div>
            <IndicadorEstado estado="PENDIENTE" />
          </div>
          <div className="cifra">
            <div className="cifra__valor">{revision.length + correccionesRevision.length}</div>
            <IndicadorEstado estado="REQUIERE_REVISION" />
          </div>
          <div className="cifra">
            <div className="cifra__valor">{sincronizados.length}</div>
            <IndicadorEstado estado="SINCRONIZADO" />
          </div>
        </div>

        {!enLinea ? (
          <Aviso tipo="info" titulo="Sin conexión">
            <p>Puede seguir registrando. Todo se enviará solo cuando vuelva la señal.</p>
          </Aviso>
        ) : null}

        {persistente === false ? (
          <Aviso tipo="advertencia" titulo="Almacenamiento no protegido">
            <p>
              El navegador podría borrar datos si se queda sin espacio. Instale la aplicación en la
              pantalla de inicio para protegerlos, y sincronice a diario.
            </p>
          </Aviso>
        ) : null}

        <div className="botonera">
          <button
            type="button"
            className="boton boton--primario"
            onClick={() => void enviarAhora()}
            disabled={ocupado || !enLinea}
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
            Actualizar catálogo
          </button>
        </div>

        {mensaje ? (
          <div role="status">
            <Aviso tipo={mensaje.tipo}>
              <p>{mensaje.texto}</p>
            </Aviso>
          </div>
        ) : null}

        {revision.length + correccionesRevision.length > 0 ? (
          <section className="pila" aria-labelledby="titulo-revision">
            <h2 id="titulo-revision">Requieren revisión</h2>
            <p className="texto-suave">
              El servidor no aceptó estos registros. Siguen guardados aquí; avise al administrador
              o reintente si el problema ya se resolvió.
            </p>
            <ul className="lista-sin-estilo">
              {revision.map((r) => (
                <Elemento
                  key={r.idCliente}
                  registro={r}
                  accion={
                    <button type="button" className="boton" onClick={() => void reintentar(r.idCliente)}>
                      Reintentar envío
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
                      Reintentar envío
                    </button>
                  }
                />
              ))}
            </ul>
          </section>
        ) : null}

        <section className="pila" aria-labelledby="titulo-pendientes">
          <h2 id="titulo-pendientes">Por enviar</h2>
          {porEnviar.length + correccionesPorEnviar.length === 0 ? (
            <p className="texto-suave">No hay registros pendientes.</p>
          ) : (
            <ul className="lista-sin-estilo">
              {porEnviar.map((r) => (
                <Elemento key={r.idCliente} registro={r} />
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
          Los registros enviados se conservan 90 días en el dispositivo.
        </p>
      </main>
    </>
  );
}

export default function PaginaSincronizacion() {
  return (
    <Protegida rol="REGISTRADOR">
      <Sincronizacion />
    </Protegida>
  );
}
