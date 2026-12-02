'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { Encabezado } from '@/componentes/encabezado';
import { IconoSalir } from '@/componentes/iconos';
import { Protegida } from '@/componentes/protegida';
import { useSesion } from '@/lib/sesion';

const SECCIONES = [
  { ruta: '/panel', nombre: 'Registros y reportes' },
  { ruta: '/panel/actividades', nombre: 'Actividades' },
  { ruta: '/panel/auditoria', nombre: 'Bitácora' },
] as const;

function NavegacionPanel() {
  const ruta = usePathname();
  const { usuario, cerrarSesion } = useSesion();

  return (
    <nav className="panel-nav" aria-label="Secciones del panel">
      <ul>
        {SECCIONES.map((s) => (
          <li key={s.ruta}>
            <Link href={s.ruta} aria-current={ruta === s.ruta ? 'page' : undefined}>
              {s.nombre}
            </Link>
          </li>
        ))}
        <li style={{ marginLeft: 'auto' }} className="fila">
          <span className="texto-suave" style={{ whiteSpace: 'nowrap' }}>
            {usuario?.nombreCompleto}
          </span>
          <button type="button" className="boton-icono" onClick={() => void cerrarSesion()}>
            <IconoSalir tamano={20} />
            Salir
          </button>
        </li>
      </ul>
    </nav>
  );
}

/** Panel del Apicultor Administrador: se usa en escritorio y con conexión. */
export default function DisenoPanel({ children }: { children: ReactNode }) {
  return (
    <Protegida rol="ADMINISTRADOR">
      <div className="panel">
        <Encabezado titulo="Panel del administrador" />
        <NavegacionPanel />
        {children}
      </div>
    </Protegida>
  );
}
