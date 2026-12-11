'use client';

import type { Rol } from '@colmenapp/shared';
import { useRouter } from 'next/navigation';
import { type ReactNode, useEffect, useState } from 'react';
import { useSesion } from '@/lib/sesion';
import { PantallaAutorizacion } from './autorizacion-datos';
import { PantallaCarga } from './estado';

/**
 * Sin señal, el registrador puede posponer la autorización de datos hasta que
 * vuelva a abrir la aplicación; vale para todas las pantallas de esta apertura.
 */
let autorizacionPospuesta = false;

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

  const [pospuesta, setPospuesta] = useState(autorizacionPospuesta);

  if (cargando || !usuario || rolIncorrecto) return <PantallaCarga />;
  // `false` explícito: un perfil guardado por una versión anterior de la
  // aplicación no trae el dato y se resuelve al refrescar la sesión con red.
  if (usuario.autorizacionDatosVigente === false && !pospuesta) {
    return (
      <PantallaAutorizacion
        alPosponer={
          usuario.rol === 'REGISTRADOR'
            ? () => {
                autorizacionPospuesta = true;
                setPospuesta(true);
              }
            : undefined
        }
      />
    );
  }
  return <>{children}</>;
}
