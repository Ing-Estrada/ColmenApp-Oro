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
import { Esqueleto } from '@/componentes/esqueleto';
import { FormularioRegistro, PaginaRegistro, migasRegistro } from '@/componentes/marco-registro';
import { MarcoCampo } from '@/componentes/marco-campo';
import type { ColmenaLocal } from '@/lib/bd-local';
import { type EstadoBorrador, useBorrador } from '@/lib/borradores';

type Campo = 'producto' | 'tipoMiel' | 'cantidadKg';
type Errores = { [C in Campo]?: string | undefined };

interface ValoresCosecha {
  producto?: ProductoCosecha;
  tipoMiel?: TipoMiel;
  cantidadKg?: number;
  notas?: string;
}

function CamposCosecha({
  colmena,
  borrador,
  inicial,
}: {
  colmena: ColmenaLocal;
  borrador: EstadoBorrador;
  inicial: ValoresCosecha;
}) {
  const [producto, setProducto] = useState<ProductoCosecha | null>(inicial.producto ?? null);
  const [tipoMiel, setTipoMiel] = useState<TipoMiel | null>(inicial.tipoMiel ?? null);
  const [cantidadKg, setCantidadKg] = useState(inicial.cantidadKg ?? 0);
  const [notas, setNotas] = useState(inicial.notas ?? '');
  const [errores, setErrores] = useState<Errores>({});

  const limpiar = (campo: Campo) => setErrores((p) => ({ ...p, [campo]: undefined }));

  // Solo lo que el apicultor tocó: un formulario intacto no deja borrador.
  const valores: ValoresCosecha = {
    ...(producto ? { producto } : {}),
    ...(producto === 'MIEL' && tipoMiel ? { tipoMiel } : {}),
    ...(cantidadKg > 0 ? { cantidadKg } : {}),
    ...(notas.trim() ? { notas } : {}),
  };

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
      borrador={borrador}
      valores={valores as Record<string, unknown>}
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

/** RF-02 · Registro de cosecha. */
function FormularioCosecha({ colmena }: { colmena: ColmenaLocal }) {
  const borrador = useBorrador(colmena.id, 'COSECHA');
  if (borrador.cargado === undefined) {
    return (
      <MarcoCampo titulo="Cosecha" migas={migasRegistro(colmena, 'Cosecha')} listo={false}>
        <Esqueleto forma="formulario" />
      </MarcoCampo>
    );
  }
  return (
    <CamposCosecha
      colmena={colmena}
      borrador={borrador}
      inicial={(borrador.cargado?.valores ?? {}) as ValoresCosecha}
    />
  );
}

export default function PaginaCosecha() {
  return (
    <Suspense fallback={null}>
      <PaginaRegistro titulo="Cosecha" Formulario={FormularioCosecha} />
    </Suspense>
  );
}
