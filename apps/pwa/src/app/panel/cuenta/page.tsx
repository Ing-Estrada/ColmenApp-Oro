'use client';

import { useEffect } from 'react';
import { Ajustes } from '@/componentes/ajustes';
import { MiCuenta } from '@/componentes/cuenta';

/** «Mi cuenta» del administrador, dentro del panel: datos, contraseña y tema. */
export default function PaginaCuentaPanel() {
  useEffect(() => {
    document.title = 'Mi cuenta · ColmenApp Oro';
  }, []);
  return (
    <main id="contenido" className="contenido">
      <h2>Mi cuenta</h2>
      <MiCuenta />
      <div className="contenido-estrecho">
        <Ajustes />
      </div>
    </main>
  );
}
