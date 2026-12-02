'use client';

import {
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { animacionPermitida } from '@/lib/preferencias';

/** Distancia de arrastre hacia abajo a partir de la cual la hoja se cierra. */
const UMBRAL_CIERRE_PX = 80;

/**
 * Hoja inferior: el único patrón de ventana modal de la aplicación
 * (docs/13, sección 4). Se apoya en `<dialog>` nativo, que atrapa el foco,
 * cierra con Escape y devuelve el foco al control que la abrió.
 *
 * El gesto de deslizar hacia abajo siempre tiene alternativa por botón: el
 * asa es un botón, y si la hoja no trae sus propias acciones se agrega
 * «Cerrar» al pie, en la zona del pulgar.
 */
export function HojaInferior({
  abierta,
  titulo,
  alCerrar,
  children,
  acciones,
}: {
  abierta: boolean;
  titulo: string;
  alCerrar: () => void;
  children?: ReactNode;
  /** Botones al pie. Si se omiten, se muestra «Cerrar». */
  acciones?: ReactNode;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();
  const [cerrando, setCerrando] = useState(false);
  const arrastre = useRef<{ inicio: number; distancia: number } | null>(null);
  /** Distancia del último arrastre: un clic que sigue a un arrastre no cierra. */
  const ultimoArrastre = useRef(0);

  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (abierta && !d.open) {
      setCerrando(false);
      d.style.removeProperty('transform');
      d.showModal();
    } else if (!abierta && d.open) {
      d.close();
    }
  }, [abierta]);

  const terminar = useCallback(() => {
    dialogo.current?.close();
    setCerrando(false);
    alCerrar();
  }, [alCerrar]);

  const cerrar = useCallback(() => {
    if (cerrando) return;
    if (!animacionPermitida()) {
      terminar();
      return;
    }
    dialogo.current?.style.removeProperty('transform');
    setCerrando(true);
  }, [cerrando, terminar]);

  const alPresionar = (e: PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    arrastre.current = { inicio: e.clientY, distancia: 0 };
  };

  const alMover = (e: PointerEvent<HTMLButtonElement>) => {
    const a = arrastre.current;
    const d = dialogo.current;
    if (!a || !d) return;
    a.distancia = Math.max(0, e.clientY - a.inicio);
    // Solo transform: seguir el dedo no recalcula el diseño.
    d.style.setProperty('transform', `translateY(${String(a.distancia)}px)`);
  };

  const alSoltar = () => {
    const a = arrastre.current;
    arrastre.current = null;
    if (!a) return;
    ultimoArrastre.current = a.distancia;
    if (a.distancia >= UMBRAL_CIERRE_PX) {
      cerrar();
    } else {
      dialogo.current?.style.removeProperty('transform');
    }
  };

  return (
    <dialog
      ref={dialogo}
      className={`hoja${cerrando ? ' hoja--cerrando' : ''}`}
      aria-labelledby={idTitulo}
      onCancel={(e) => {
        e.preventDefault();
        cerrar();
      }}
      onClick={(e) => {
        // Un toque en el velo (fuera del contenido) cierra la hoja.
        if (e.target === dialogo.current) cerrar();
      }}
      onAnimationEnd={(e) => {
        if (cerrando && e.target === dialogo.current) terminar();
      }}
    >
      <button
        type="button"
        className="hoja__asa"
        aria-label="Cerrar. También puede deslizar hacia abajo."
        onPointerDown={alPresionar}
        onPointerMove={alMover}
        onPointerUp={alSoltar}
        onPointerCancel={alSoltar}
        onClick={() => {
          // Tras un arrastre el navegador también emite un clic: se ignora.
          if (ultimoArrastre.current > 6) {
            ultimoArrastre.current = 0;
            return;
          }
          cerrar();
        }}
      />
      <div className="hoja__interior">
        <h2 id={idTitulo} className="hoja__titulo">
          {titulo}
        </h2>
        {children}
        <div className="botonera">
          {acciones ?? (
            <button type="button" className="boton boton--secundario" onClick={cerrar}>
              Cerrar
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
