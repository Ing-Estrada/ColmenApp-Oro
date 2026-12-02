'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { avisoActual, cerrarAviso, suscribirAvisos } from '@/lib/avisos';

/**
 * Aviso temporal sobre el pie de pantalla, con acción opcional («Deshacer»).
 * Se anuncia a los lectores de pantalla y desaparece solo; la acción tiene el
 * tamaño de cualquier botón de campo.
 */
export function AvisoTemporalVisible() {
  const aviso = useSyncExternalStore(suscribirAvisos, avisoActual, () => null);

  useEffect(() => {
    if (!aviso) return;
    const t = window.setTimeout(() => cerrarAviso(aviso.id), aviso.duracion);
    return () => window.clearTimeout(t);
  }, [aviso]);

  return (
    <div role="status" aria-live="polite" className="solo-lectores-contenedor">
      {aviso ? (
        <div className="aviso-temporal" key={aviso.id}>
          <span>{aviso.mensaje}</span>
          {aviso.accion ? (
            <button
              type="button"
              className="boton"
              onClick={() => {
                aviso.accion?.alActivar();
                cerrarAviso(aviso.id);
              }}
            >
              {aviso.accion.etiqueta}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
