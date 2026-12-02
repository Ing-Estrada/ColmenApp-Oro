'use client';

import { CerrarSesion, Ajustes } from '@/componentes/ajustes';
import { MiCuenta } from '@/componentes/cuenta';
import { MarcoCampo } from '@/componentes/marco-campo';
import { Protegida } from '@/componentes/protegida';

/** Sección «Cuenta» de campo: datos, contraseña, ajustes del teléfono y salida. */
export default function PaginaCuenta() {
  return (
    <Protegida rol="REGISTRADOR">
      <MarcoCampo titulo="Cuenta" migas={[{ etiqueta: 'Cuenta' }]} navegacion>
        <MiCuenta />
        <Ajustes />
        <CerrarSesion />
      </MarcoCampo>
    </Protegida>
  );
}
