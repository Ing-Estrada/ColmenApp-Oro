'use client';

import { type ReactNode, useEffect } from 'react';
import { anotarDireccion } from '@/lib/navegacion';
import { aplicarPreferencias, leerPreferencias, vigilarRendimiento } from '@/lib/preferencias';
import { ProveedorSesion } from '@/lib/sesion';

export function Proveedores({ children }: { children: ReactNode }) {
  useEffect(() => {
    // El guion de <head> ya aplicó tema y movimiento; aquí se carga el estado
    // en memoria (vibración incluida) y se mide si el teléfono sostiene la
    // animación.
    aplicarPreferencias(leerPreferencias());
    vigilarRendimiento();

    // El gesto o botón «atrás» del sistema siempre es retroceder: la pantalla
    // que llega entra desde la izquierda y recupera su desplazamiento.
    const alRetroceder = () => anotarDireccion('atras');
    window.addEventListener('popstate', alRetroceder);
    return () => window.removeEventListener('popstate', alRetroceder);
  }, []);

  return <ProveedorSesion>{children}</ProveedorSesion>;
}
