'use client';

import {
  ETIQUETAS,
  PRODUCTOS_COSECHA,
  type ProductoCosecha,
  TIPOS_MIEL,
  type TipoMiel,
} from '@colmenapp/shared';
import { Suspense, useState } from 'react';
import { DictadoNotas, GrupoOpciones, Pulsador } from '@/componentes/campos';
import { PantallaCarga } from '@/componentes/estado';
import { FormularioRegistro, PaginaRegistro } from '@/componentes/marco-registro';
import type { ColmenaLocal } from '@/lib/bd-local';

type Campo = 'producto' | 'tipoMiel' | 'cantidadKg';
type Errores = { [C in Campo]?: string | undefined };

/** RF-02 · Registro de cosecha. */
function FormularioCosecha({ colmena }: { colmena: ColmenaLocal }) {
  const [producto, setProducto] = useState<ProductoCosecha | null>(null);
  const [tipoMiel, setTipoMiel] = useState<TipoMiel | null>(null);
  const [cantidadKg, setCantidadKg] = useState(0);
  const [notas, setNotas] = useState('');
  const [errores, setErrores] = useState<Errores>({});

  const limpiar = (campo: Campo) => setErrores((p) => ({ ...p, [campo]: undefined }));

  const construir = () => {
    const e: Errores = {};
    if (!producto) e.producto = 'Toque el producto que cosechó.';
    if (producto === 'MIEL' && !tipoMiel) e.tipoMiel = 'Toque el tipo de miel cosechada.';
    if (cantidadKg <= 0) {
      e.cantidadKg = 'La cantidad debe ser mayor que cero. Ajústela con los botones + y −.';
    }
    setErrores(e);
    if (!producto || Object.values(e).some(Boolean)) return null;

    return {
      producto,
      cantidadKg,
      // El tipo de miel solo existe si el producto es miel (regla del esquema).
      ...(producto === 'MIEL' && tipoMiel ? { tipoMiel } : {}),
      ...(notas.trim() ? { notas: notas.trim() } : {}),
    };
  };

  return (
    <FormularioRegistro
      tipo="COSECHA"
      titulo="Cosecha"
      colmena={colmena}
      construir={construir}
      datosFaltantes={Object.values(errores).filter(Boolean).length}
    >
      <GrupoOpciones
        id="producto"
        etiqueta="Producto cosechado"
        opciones={PRODUCTOS_COSECHA}
        etiquetas={ETIQUETAS.productoCosecha}
        valor={producto}
        alCambiar={(v) => {
          setProducto(v);
          if (v !== 'MIEL') setTipoMiel(null);
          limpiar('producto');
          limpiar('tipoMiel');
        }}
        error={errores.producto}
      />
      {producto === 'MIEL' ? (
        <GrupoOpciones
          id="tipoMiel"
          etiqueta="Tipo de miel"
          opciones={TIPOS_MIEL}
          etiquetas={ETIQUETAS.tipoMiel}
          valor={tipoMiel}
          alCambiar={(v) => {
            setTipoMiel(v);
            limpiar('tipoMiel');
          }}
          error={errores.tipoMiel}
        />
      ) : null}
      <Pulsador
        id="cantidadKg"
        etiqueta="Cantidad cosechada"
        ayuda="Mantenga presionado + o − para avanzar rápido."
        valor={cantidadKg}
        alCambiar={(v) => {
          setCantidadKg(v);
          limpiar('cantidadKg');
        }}
        min={0}
        max={100}
        paso={1}
        pasoFino={0.1}
        decimales={2}
        unidad="kg"
        error={errores.cantidadKg}
        permitirTeclado
      />
      <DictadoNotas
        id="notas"
        etiqueta="Notas"
        ayuda="Opcional."
        valor={notas}
        alCambiar={setNotas}
        maximo={1_000}
      />
    </FormularioRegistro>
  );
}

export default function PaginaCosecha() {
  return (
    <Suspense fallback={<PantallaCarga />}>
      <PaginaRegistro titulo="Cosecha" Formulario={FormularioCosecha} />
    </Suspense>
  );
}
