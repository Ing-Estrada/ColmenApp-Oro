'use client';

import type { Rol } from '@colmenapp/shared';
import { useRouter } from 'next/navigation';
import { type ReactNode, useEffect } from 'react';
import { useSesion } from '@/lib/sesion';
import { PantallaCarga } from './estado';

export function rutaInicial(rol: Rol): string {
  return rol === 'ADMINISTRADOR' ? '/panel' : '/';
}

/**
 * Muestra su contenido solo con sesión y, si se indica, con el rol correcto.
 *
 * Es una comodidad de navegación, no una barrera de seguridad: la API
 * verifica el permiso en cada petición (RNF-04).
 */
export function Protegida({ rol, children }: { rol?: Rol; children: ReactNode }) {
  const { usuario, cargando } = useSesion();
  const router = useRouter();
  const rolIncorrecto = Boolean(usuario && rol && usuario.rol !== rol);

  useEffect(() => {
    if (cargando) return;
    if (!usuario) router.replace('/ingreso');
    else if (rolIncorrecto) router.replace(rutaInicial(usuario.rol));
  }, [cargando, usuario, rolIncorrecto, router]);

  if (cargando || !usuario || rolIncorrecto) return <PantallaCarga />;
  return <>{children}</>;
}
