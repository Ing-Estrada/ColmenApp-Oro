'use client';

import { useLiveQuery } from 'dexie-react-hooks';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { bdLocal } from '@/lib/bd-local';
import { useSesion } from '@/lib/sesion';
import {
  IconoAtras,
  IconoCheck,
  IconoPunto,
  IconoSinRed,
  IconoSol,
  IconoTriangulo,
  MarcaHex,
} from './iconos';

const CLAVE_CONTRASTE = 'colmenapp:contraste';

export function useEnLinea(): boolean {
  const [enLinea, setEnLinea] = useState(true);
  useEffect(() => {
    const actualizar = () => setEnLinea(navigator.onLine);
    actualizar();
    window.addEventListener('online', actualizar);
    window.addEventListener('offline', actualizar);
    return () => {
      window.removeEventListener('online', actualizar);
      window.removeEventListener('offline', actualizar);
    };
  }, []);
  return enLinea;
}

/**
 * Conmutador persistente de alto contraste (guía, sección 6). Es una
 * herramienta de trabajo para el sol de media mañana, no un ajuste escondido.
 */
function ConmutadorContraste() {
  const [alto, setAlto] = useState(false);

  useEffect(() => {
    setAlto(document.documentElement.dataset['contraste'] === 'alto');
  }, []);

  const alternar = () => {
    const nuevo = !alto;
    setAlto(nuevo);
    if (nuevo) document.documentElement.dataset['contraste'] = 'alto';
    else delete document.documentElement.dataset['contraste'];
    try {
      localStorage.setItem(CLAVE_CONTRASTE, nuevo ? 'alto' : 'normal');
    } catch {
      // Almacenamiento bloqueado: el modo dura lo que dure la página.
    }
  };

  return (
    <button
      type="button"
      className="boton-icono"
      aria-pressed={alto}
      onClick={alternar}
      title="Alto contraste para trabajar al sol"
    >
      <IconoSol />
      <span className="solo-lectores">Alto contraste</span>
    </button>
  );
}

/** Resumen de la cola local, visible en todas las pantallas de campo. */
function IndicadorSincronizacion() {
  const enLinea = useEnLinea();
  const conteo = useLiveQuery(async () => {
    const [porEnviar, revision] = await Promise.all([
      bdLocal.registros.where('estado').anyOf('PENDIENTE', 'ENVIANDO').count(),
      bdLocal.registros.where('estado').equals('REQUIERE_REVISION').count(),
    ]);
    return { porEnviar, revision };
  }, []);

  if (!conteo) return null;

  let contenido;
  let clase = 'indicador-sinc';
  if (conteo.revision > 0) {
    clase += ' indicador-sinc--revision';
    contenido = (
      <>
        <IconoTriangulo tamano={20} /> {conteo.revision} por revisar
      </>
    );
  } else if (conteo.porEnviar > 0) {
    contenido = (
      <>
        <IconoPunto tamano={20} /> {conteo.porEnviar} por enviar
      </>
    );
  } else {
    contenido = (
      <>
        <IconoCheck tamano={20} /> Al día
      </>
    );
  }

  return (
    <>
      {!enLinea ? (
        <span className="boton-icono" title="Sin conexión: los registros se guardan en el dispositivo">
          <IconoSinRed />
          <span className="solo-lectores">Sin conexión</span>
        </span>
      ) : null}
      <Link href="/sincronizacion" className={clase}>
        {contenido}
      </Link>
      {/* Región activa: anuncia los cambios de estado sin mover el foco (WCAG 4.1.3). */}
      <span className="solo-lectores" role="status" aria-live="polite">
        {conteo.revision > 0
          ? `${String(conteo.revision)} registros requieren revisión`
          : conteo.porEnviar > 0
            ? `${String(conteo.porEnviar)} registros guardados en el dispositivo, por enviar`
            : 'Todos los registros están sincronizados'}
        {enLinea ? '' : '. Sin conexión'}
      </span>
    </>
  );
}

export function Encabezado({ titulo, volverA }: { titulo: string; volverA?: string }) {
  const { usuario } = useSesion();

  // Título de la pestaña por pantalla (WCAG 2.4.2).
  useEffect(() => {
    document.title = titulo === 'ColmenApp Oro' ? titulo : `${titulo} · ColmenApp Oro`;
  }, [titulo]);

  return (
    <header className="encabezado">
      <div className="encabezado__barra">
        {volverA ? (
          <Link href={volverA} className="boton-icono" aria-label="Volver">
            <IconoAtras tamano={28} />
          </Link>
        ) : (
          <MarcaHex />
        )}
        <h1 className="encabezado__titulo">
          <span>{titulo}</span>
        </h1>
        {usuario?.rol === 'REGISTRADOR' ? <IndicadorSincronizacion /> : null}
        <ConmutadorContraste />
      </div>
    </header>
  );
}
