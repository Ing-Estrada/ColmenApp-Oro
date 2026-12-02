'use client';

import Link from 'next/link';
import type { MouseEvent } from 'react';
import { anotarDireccion, direccionEntre, guardarDesplazamiento } from '@/lib/navegacion';
import { IconoAtras, IconoFlecha, MarcaHex, TAMANO_ICONO } from './iconos';

export interface Miga {
  readonly etiqueta: string;
  /** Sin `href`, es el nivel actual. */
  readonly href?: string;
}

/**
 * Prepara una navegación desde las migas o el botón de volver: si la pantalla
 * la intercepta (una inspección a medio hacer pide confirmar), no navega.
 */
function alElegir(
  e: MouseEvent<HTMLAnchorElement>,
  href: string,
  interceptar?: (destino: string) => boolean,
): void {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
  if (interceptar?.(href)) {
    e.preventDefault();
    return;
  }
  guardarDesplazamiento();
  anotarDireccion(direccionEntre(`${location.pathname}${location.search}`, href));
}

/**
 * Migas de pan permanentes (especificación §1). En móvil se colapsan y
 * muestran siempre el nivel actual y su padre inmediato
 * («… › Colmena BO-2007 › Inspección»); desde 600 px se ven completas.
 * El botón de volver, a la izquierda, sube al padre: es el retroceso
 * jerárquico visible que acompaña al gesto del sistema.
 */
export function Migas({
  migas,
  interceptarSalida,
}: {
  migas: readonly Miga[];
  interceptarSalida?: (destino: string) => boolean;
}) {
  const padre = migas.length > 1 ? migas[migas.length - 2] : undefined;
  const raiz = migas[0];
  const colapsa = migas.length > 2;

  return (
    <>
      {padre?.href ? (
        <Link
          href={padre.href}
          className="boton-volver"
          aria-label={`Volver a ${padre.etiqueta}`}
          onClick={(e) => alElegir(e, padre.href as string, interceptarSalida)}
        >
          <IconoAtras tamano={TAMANO_ICONO.l} />
        </Link>
      ) : (
        <span className="boton-volver" aria-hidden="true">
          <MarcaHex />
        </span>
      )}
      <nav className="migas" aria-label="Ubicación">
        <ol className="migas__lista">
          {colapsa && raiz?.href ? (
            <li className="migas__elemento migas__elemento--resumen">
              <Link
                href={raiz.href}
                className="migas__enlace"
                aria-label={`Ir a ${raiz.etiqueta}`}
                onClick={(e) => alElegir(e, raiz.href as string, interceptarSalida)}
              >
                …
              </Link>
              <IconoFlecha className="migas__separador" tamano={TAMANO_ICONO.xs} />
            </li>
          ) : null}
          {migas.map((m, i) => {
            const esActual = i === migas.length - 1;
            // En móvil se ocultan los niveles anteriores al padre inmediato.
            const oculta = colapsa && i < migas.length - 2;
            return (
              <li
                key={`${m.etiqueta}-${String(i)}`}
                className={`migas__elemento${oculta ? ' migas__elemento--oculto-movil' : ''}`}
              >
                {esActual || !m.href ? (
                  <span className="migas__actual" aria-current={esActual ? 'page' : undefined}>
                    {m.etiqueta}
                  </span>
                ) : (
                  <Link
                    href={m.href}
                    className="migas__enlace"
                    onClick={(e) => alElegir(e, m.href as string, interceptarSalida)}
                  >
                    {m.etiqueta}
                  </Link>
                )}
                {esActual ? null : (
                  <IconoFlecha className="migas__separador" tamano={TAMANO_ICONO.xs} />
                )}
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}
