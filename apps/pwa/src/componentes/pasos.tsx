'use client';

import type { CSSProperties } from 'react';
import { IconoGuardado, TAMANO_ICONO } from './iconos';

const horaCorta = new Intl.DateTimeFormat('es-CO', {
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'America/Bogota',
});

/**
 * Indicador de pasos de la inspección (especificación §1): «Paso 3 de 6» y
 * una barra de progreso. Es el patrón de las tareas lineales; las migas son el
 * de la jerarquía, y nunca se mezclan (docs/12).
 */
export function IndicadorPasos({
  actual,
  total,
  titulo,
  guardadoEn,
}: {
  actual: number;
  total: number;
  titulo: string;
  /** Momento del último guardado local, para el sello «Guardado localmente · 10:42». */
  guardadoEn: number | null;
}) {
  const estilo = { '--progreso': String(actual / total) } as CSSProperties;
  return (
    <div className="pasos">
      <div className="pasos__encabezado">
        <p className="pasos__texto">
          Paso {actual} de {total} · {titulo}
        </p>
        <SelloGuardado guardadoEn={guardadoEn} />
      </div>
      <div
        className="pasos__barra"
        role="progressbar"
        aria-label="Avance de la inspección"
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={actual}
        aria-valuetext={`Paso ${String(actual)} de ${String(total)}`}
      >
        <div className="pasos__progreso" style={estilo} />
      </div>
    </div>
  );
}

/**
 * «¿Se guardó?» sin explorar: el sello cambia en cada guardado local y se
 * anuncia a los lectores de pantalla.
 */
export function SelloGuardado({ guardadoEn }: { guardadoEn: number | null }) {
  return (
    <p className="sello-guardado" role="status" aria-live="polite">
      {guardadoEn ? (
        <>
          <IconoGuardado tamano={TAMANO_ICONO.s} />
          Guardado localmente · {horaCorta.format(guardadoEn)}
        </>
      ) : (
        <span className="texto-suave">Se guarda en el teléfono al avanzar</span>
      )}
    </p>
  );
}
