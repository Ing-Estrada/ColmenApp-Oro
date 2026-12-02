'use client';

import { MiCuenta } from '@/componentes/cuenta';
import { Encabezado } from '@/componentes/encabezado';
import { Protegida } from '@/componentes/protegida';

/** «Mi cuenta» del registrador. El administrador tiene la suya dentro del panel. */
export default function PaginaCuenta() {
  return (
    <Protegida rol="REGISTRADOR">
      <Encabezado titulo="Mi cuenta" volverA="/" />
      <main id="contenido" className="contenido">
        <MiCuenta />
      </main>
    </Protegida>
  );
}
