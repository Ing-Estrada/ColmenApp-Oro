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
  { ruta: '/panel/productividad', nombre: 'Más productoras' },
  { ruta: '/panel/necesidades', nombre: 'Necesidades' },
  { ruta: '/panel/actividades', nombre: 'Actividades' },
  { ruta: '/panel/estructura', nombre: 'Apiarios y colmenas' },
  { ruta: '/panel/usuarios', nombre: 'Usuarios' },
  { ruta: '/panel/auditoria', nombre: 'Bitácora' },
] as const;

/** Quién tiene la sesión, su cuenta y la salida, en la franja superior. */
function CuentaPanel() {
  const ruta = usePathname();
  const { usuario, cerrarSesion } = useSesion();
  return (
    <div className="encabezado__cuenta">
      <span className="encabezado__usuario">{usuario?.nombreCompleto}</span>
      <Link
        href="/panel/cuenta"
        className="boton-icono"
        aria-current={ruta === '/panel/cuenta' ? 'page' : undefined}
      >
        Mi cuenta
      </Link>
      <button type="button" className="boton-icono" onClick={() => void cerrarSesion()}>
        <IconoSalir tamano={20} />
        Salir
      </button>
    </div>
  );
}

function NavegacionPanel() {
  const ruta = usePathname();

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
      </ul>
    </nav>
  );
}

/** Panel del Apicultor Administrador: se usa en escritorio y con conexión. */
export default function DisenoPanel({ children }: { children: ReactNode }) {
  return (
    <Protegida rol="ADMINISTRADOR">
      <div className="panel">
        <Encabezado titulo="Panel del administrador" acciones={<CuentaPanel />} />
        <NavegacionPanel />
        {children}
      </div>
    </Protegida>
  );
}
