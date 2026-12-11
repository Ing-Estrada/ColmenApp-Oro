'use client';

import { useLiveQuery } from 'dexie-react-hooks';
import Link from 'next/link';
import { type ReactNode, useState } from 'react';
import { obtenerTokenAcceso } from '@/lib/api';
import { enviarAhora, resumenCola } from '@/lib/cola-sincronizacion';
import { useEnLinea } from '@/lib/conexion';
import { VIBRACION, vibrar } from '@/lib/hapticos';
import { Aviso } from './estado';
import { HojaInferior } from './hoja-inferior';
import { IconoCheck, IconoPunto, IconoSinRed, IconoTriangulo, TAMANO_ICONO } from './iconos';

function plural(n: number, uno: string, varios: string): string {
  return `${String(n)} ${n === 1 ? uno : varios}`;
}

/**
 * Estado de envío global, en la franja superior de toda pantalla de campo
 * (especificación §1): responde «¿ya se envió?» sin explorar. Tocarlo abre
 * el detalle por tipo de registro y «Enviar ahora».
 */
export function EstadoEnvio() {
  const enLinea = useEnLinea();
  const cola = useLiveQuery(resumenCola, []);
  const [abierta, setAbierta] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState<{
    tipo: 'exito' | 'error' | 'info';
    texto: string;
  } | null>(null);

  if (!cola) return null;

  const { porEnviar, revision } = cola;
  let clase = 'chip-envio';
  let icono = <IconoCheck tamano={TAMANO_ICONO.s} />;
  // El nombre accesible empieza con lo que se ve («Al día», «3 pendientes»):
  // quien maneja el teléfono por voz dice lo que lee (WCAG 2.5.3). En pantallas
  // angostas solo se ve la cifra, que también queda al principio del nombre.
  let visible = 'Al día';
  let corto: ReactNode = <span className="chip-envio__palabra">{visible}</span>;
  let largo = 'Todo está enviado.';
  if (revision > 0) {
    clase += ' chip-envio--revision';
    icono = <IconoTriangulo tamano={TAMANO_ICONO.s} />;
    visible = `${String(revision)} por revisar`;
    corto = (
      <>
        {revision}
        <span className="chip-envio__palabra"> por revisar</span>
      </>
    );
    largo = `${plural(revision, 'registro requiere', 'registros requieren')} revisión.`;
  } else if (porEnviar > 0) {
    clase += ' chip-envio--pendiente';
    icono = enLinea ? (
      <IconoPunto tamano={TAMANO_ICONO.s} />
    ) : (
      <IconoSinRed tamano={TAMANO_ICONO.s} />
    );
    const palabra = porEnviar === 1 ? 'pendiente' : 'pendientes';
    visible = `${String(porEnviar)} ${palabra}`;
    corto = (
      <>
        {porEnviar}
        <span className="chip-envio__palabra"> {palabra}</span>
      </>
    );
    largo = `${plural(porEnviar, 'registro pendiente', 'registros pendientes')} de enviar.`;
  }

  const enviar = async () => {
    setEnviando(true);
    setResultado(null);
    const r = await enviarAhora(obtenerTokenAcceso);
    setEnviando(false);
    if (r.fallo) {
      setResultado({
        tipo: 'error',
        texto: 'No se pudo conectar con el servidor. Todo sigue guardado en el teléfono.',
      });
    } else if (r.enviados + r.rechazados === 0) {
      setResultado({
        tipo: 'info',
        texto: 'No había nada por enviar, o la sesión necesita renovarse.',
      });
    } else {
      vibrar(VIBRACION.guardado);
      setResultado({
        tipo: r.rechazados ? 'error' : 'exito',
        texto:
          `${plural(r.enviados, 'registro enviado', 'registros enviados')}` +
          (r.rechazados ? `; ${plural(r.rechazados, 'requiere', 'requieren')} revisión.` : '.'),
      });
    }
  };

  return (
    <>
      <button
        type="button"
        className={clase}
        aria-label={`${visible}. ${largo} Ver detalle y enviar.`}
        onClick={() => {
          setResultado(null);
          setAbierta(true);
        }}
      >
        {icono}
        <span aria-hidden="true">{corto}</span>
      </button>

      <HojaInferior
        abierta={abierta}
        titulo="Estado de envío"
        alCerrar={() => setAbierta(false)}
        acciones={
          <>
            <button
              type="button"
              className="boton boton--primario"
              onClick={() => void enviar()}
              disabled={enviando || !enLinea || porEnviar + revision === 0}
            >
              {enviando ? 'Enviando…' : 'Enviar ahora'}
            </button>
            <Link
              href="/sincronizacion"
              className="boton boton--secundario"
              onClick={() => setAbierta(false)}
            >
              Ver el detalle de cada registro
            </Link>
            <button type="button" className="boton" onClick={() => setAbierta(false)}>
              Cerrar
            </button>
          </>
        }
      >
        <p className="texto-medio">{largo}</p>
        {porEnviar > 0 ? (
          <ul className="lista-sin-estilo">
            {cola.colmenasNuevas ? (
              <li>{plural(cola.colmenasNuevas, 'colmena nueva', 'colmenas nuevas')}</li>
            ) : null}
            {cola.inspecciones ? (
              <li>{plural(cola.inspecciones, 'inspección', 'inspecciones')}</li>
            ) : null}
            {cola.cosechas ? <li>{plural(cola.cosechas, 'cosecha', 'cosechas')}</li> : null}
            {cola.sanidad ? (
              <li>{plural(cola.sanidad, 'registro de sanidad', 'registros de sanidad')}</li>
            ) : null}
            {cola.correcciones ? (
              <li>{plural(cola.correcciones, 'corrección', 'correcciones')}</li>
            ) : null}
          </ul>
        ) : null}
        {!enLinea ? (
          <Aviso tipo="info">
            <p>Sin conexión: se enviarán solos cuando vuelva la señal. Nada se pierde.</p>
          </Aviso>
        ) : null}
        {resultado ? (
          <div role="status">
            <Aviso tipo={resultado.tipo}>
              <p>{resultado.texto}</p>
            </Aviso>
          </div>
        ) : null}
      </HojaInferior>
    </>
  );
}
