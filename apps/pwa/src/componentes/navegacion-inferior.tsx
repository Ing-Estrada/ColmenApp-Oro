'use client';

import { useLiveQuery } from 'dexie-react-hooks';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ComponentType } from 'react';
import { bdLocal, contarCola } from '@/lib/bd-local';
import { anotarDireccion, guardarDesplazamiento } from '@/lib/navegacion';
import {
  IconoColmena,
  IconoPersona,
  IconoPortapapeles,
  IconoSincronizar,
  TAMANO_ICONO,
} from './iconos';

interface Seccion {
  readonly href: string;
  readonly etiqueta: string;
  readonly Icono: ComponentType<{ tamano?: number }>;
  readonly activa: (ruta: string) => boolean;
  readonly contador?: 'tareas' | 'envios';
}

const SECCIONES: readonly Seccion[] = [
  {
    href: '/',
    etiqueta: 'Apiarios',
    Icono: IconoColmena,
    activa: (r) =>
      r === '/' ||
      r.startsWith('/apiario') ||
      r.startsWith('/colmena') ||
      r.startsWith('/registro'),
  },
  {
    href: '/tareas',
    etiqueta: 'Actividades',
    Icono: IconoPortapapeles,
    activa: (r) => r.startsWith('/tareas'),
    contador: 'tareas',
  },
  {
    href: '/sincronizacion',
    etiqueta: 'Envíos',
    Icono: IconoSincronizar,
    activa: (r) => r.startsWith('/sincronizacion'),
    contador: 'envios',
  },
  {
    href: '/cuenta',
    etiqueta: 'Cuenta',
    Icono: IconoPersona,
    activa: (r) => r.startsWith('/cuenta'),
  },
];

/**
 * Navegación inferior fija con las secciones principales (especificación
 * §2): en la zona del pulgar, sin cajón lateral ni menús en las esquinas
 * superiores. Se oculta en los formularios, donde el pie lo ocupa la acción.
 */
export function NavegacionInferior() {
  const ruta = usePathname();
  const cuentas = useLiveQuery(async () => {
    const [tareas, cola] = await Promise.all([bdLocal.tareas.count(), contarCola()]);
    return { tareas, envios: cola.porEnviar + cola.revision };
  }, []);

  return (
    <nav className="nav-inferior" aria-label="Secciones">
      <ul className="nav-inferior__lista">
        {SECCIONES.map(({ href, etiqueta, Icono, activa, contador }) => {
          const n = contador && cuentas ? cuentas[contador] : 0;
          const actual = activa(ruta);
          return (
            <li key={href}>
              <Link
                href={href}
                className="nav-inferior__enlace"
                aria-current={actual ? 'page' : undefined}
                onClick={() => {
                  guardarDesplazamiento();
                  anotarDireccion('lateral');
                }}
              >
                <Icono tamano={TAMANO_ICONO.m} />
                {etiqueta}
                {n > 0 ? (
                  <span className="nav-inferior__contador">
                    {n}
                    <span className="solo-lectores">
                      {contador === 'tareas' ? ' pendientes' : ' por enviar'}
                    </span>
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
