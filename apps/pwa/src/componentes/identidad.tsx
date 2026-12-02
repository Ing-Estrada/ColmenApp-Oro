'use client';

import { useEffect } from 'react';
import { avisarMontaje } from '@/lib/navegacion';

export interface DatosIdentidad {
  readonly codigo: string;
  readonly apiario: string;
  /** Fecha y hora de la visita o del registro, ya formateadas. */
  readonly fecha?: string;
  /** Qué se está haciendo: «Inspección», «Cosecha», «Corrección»… */
  readonly tarea?: string;
}

/**
 * Identidad de la colmena, fija en la franja superior mientras se captura
 * (especificación §1). Registrar en la colmena equivocada es el error más
 * costoso del dominio: el código no debe salir nunca de la pantalla.
 *
 * El código lleva `view-transition-name` para la transición de elemento
 * compartido desde la tarjeta del apiario; al montarse avisa a la transición.
 */
export function IdentidadColmena({ codigo, apiario, fecha, tarea }: DatosIdentidad) {
  useEffect(() => {
    avisarMontaje();
  }, []);

  return (
    <div className="identidad">
      <div className="identidad__interior">
        <p className="identidad__codigo" aria-label={`Colmena ${codigo}`}>
          {codigo}
        </p>
        <p className="identidad__detalle">
          <span>{apiario}</span>
          {tarea || fecha ? (
            <span>
              {tarea}
              {tarea && fecha ? ' · ' : ''}
              {fecha}
            </span>
          ) : null}
        </p>
      </div>
    </div>
  );
}
