'use client';

import { type ReactNode, useEffect } from 'react';
import { MarcaHex } from './iconos';

/** Se conserva aquí por compatibilidad; vive en `lib/conexion.ts`. */
export { useEnLinea } from '@/lib/conexion';

/**
 * Encabezado del panel del administrador (escritorio). La interfaz de campo
 * usa `MarcoCampo`, con migas, identidad de la colmena y estado de envío.
 * El tema se elige en «Mi cuenta › Ajustes» en ambos casos.
 */
export function Encabezado({ titulo, acciones }: { titulo: string; acciones?: ReactNode }) {
  // Título de la pestaña por pantalla (WCAG 2.4.2).
  useEffect(() => {
    document.title = titulo === 'ColmenApp Oro' ? titulo : `${titulo} · ColmenApp Oro`;
  }, [titulo]);

  return (
    <header className="encabezado">
      <div className="encabezado__barra">
        <MarcaHex />
        <h1 className="encabezado__titulo">
          <span>{titulo}</span>
        </h1>
        {acciones}
      </div>
    </header>
  );
}
