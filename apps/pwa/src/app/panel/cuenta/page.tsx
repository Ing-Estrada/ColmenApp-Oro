'use client';

import { useEffect } from 'react';
import { MiCuenta } from '@/componentes/cuenta';

/** «Mi cuenta» del administrador, dentro del panel. */
export default function PaginaCuentaPanel() {
  useEffect(() => {
    document.title = 'Mi cuenta · ColmenApp Oro';
  }, []);
  return (
    <main id="contenido" className="contenido">
      <h2>Mi cuenta</h2>
      <MiCuenta />
    </main>
  );
}
