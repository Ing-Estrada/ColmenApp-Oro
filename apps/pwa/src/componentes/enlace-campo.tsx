'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ComponentProps, MouseEvent, ReactNode } from 'react';
import {
  anotarDireccion,
  direccionEntre,
  guardarDesplazamiento,
  navegarConElementoCompartido,
} from '@/lib/navegacion';

/**
 * Enlace entre pantallas de campo: anota la dirección de la transición según
 * la jerarquía y guarda el desplazamiento para restaurarlo al volver.
 *
 * Con `compartido`, el elemento marcado con `data-compartido` dentro del
 * enlace (el código de la colmena) viaja hasta la franja de identidad del
 * destino (API View Transitions, mejora progresiva).
 */
export function EnlaceCampo({
  href,
  compartido = false,
  onClick,
  children,
  ...resto
}: Omit<ComponentProps<typeof Link>, 'href'> & {
  href: string;
  compartido?: boolean;
  children: ReactNode;
}) {
  const router = useRouter();

  const alElegir = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    guardarDesplazamiento();
    anotarDireccion(direccionEntre(`${location.pathname}${location.search}`, href));
    if (compartido) {
      e.preventDefault();
      const origen = e.currentTarget.querySelector<HTMLElement>('[data-compartido]');
      navegarConElementoCompartido(() => router.push(href), origen);
    }
  };

  return (
    <Link href={href} onClick={alElegir} {...resto}>
      {children}
    </Link>
  );
}
