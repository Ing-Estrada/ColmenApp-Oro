'use client';

import { ETIQUETAS, UNIDADES_DOSIS, type UnidadDosis } from '@colmenapp/shared';
import { Suspense, useState } from 'react';
import {
  DictadoNotas,
  GrupoOpciones,
  OpcionSugerida,
  Pulsador,
  recordarValor,
} from '@/componentes/campos';
import { PantallaCarga } from '@/componentes/estado';
import { FormularioRegistro, PaginaRegistro } from '@/componentes/marco-registro';
import type { ColmenaLocal } from '@/lib/bd-local';

/** Productos y motivos frecuentes, para tocar en lugar de escribir. */
const PRODUCTOS = [
  'Ácido oxálico',
  'Ácido fórmico',
  'Timol',
  'Jarabe de azúcar',
  'Torta proteica',
  'Vitaminas',
] as const;

const MOTIVOS = [
  'Varroa',
  'Nosemosis',
  'Loque',
  'Polilla de la cera',
  'Alimentación de sostenimiento',
  'Alimentación de estímulo',
] as const;

type Campo = 'productoAplicado' | 'motivo' | 'dosis' | 'unidadDosis';
type Errores = { [C in Campo]?: string | undefined };

/** RF-03 · Registro de sanidad y nutrición. */
function FormularioSanidad({ colmena }: { colmena: ColmenaLocal }) {
  const [productoAplicado, setProductoAplicado] = useState('');
  const [motivo, setMotivo] = useState('');
  const [dosis, setDosis] = useState(0);
  const [unidadDosis, setUnidadDosis] = useState<UnidadDosis | null>(null);
  const [diasRetiro, setDiasRetiro] = useState(0);
  const [notas, setNotas] = useState('');
  const [errores, setErrores] = useState<Errores>({});

  const limpiar = (campo: Campo) => setErrores((p) => ({ ...p, [campo]: undefined }));

  const construir = () => {
    const producto = productoAplicado.trim();
    const razon = motivo.trim();
    const e: Errores = {};
    if (!producto) e.productoAplicado = 'Toque el producto aplicado o escriba cuál en «Otro».';
    if (!razon) e.motivo = 'Toque el motivo de la aplicación o escriba cuál en «Otro».';
    if (dosis <= 0) e.dosis = 'La dosis debe ser mayor que cero. Ajústela con + y −.';
    if (!unidadDosis) e.unidadDosis = 'Toque la unidad de la dosis.';
    setErrores(e);
    if (!unidadDosis || Object.values(e).some(Boolean)) return null;

    recordarValor('productoAplicado', producto, PRODUCTOS);
    recordarValor('motivo', razon, MOTIVOS);

    return {
      productoAplicado: producto,
      motivo: razon,
      dosis,
      unidadDosis,
      diasRetiro,
      ...(notas.trim() ? { notas: notas.trim() } : {}),
    };
  };

  return (
    <FormularioRegistro
      tipo="SANIDAD"
      titulo="Sanidad y nutrición"
      colmena={colmena}
      construir={construir}
      datosFaltantes={Object.values(errores).filter(Boolean).length}
    >
      <OpcionSugerida
        id="productoAplicado"
        etiqueta="Producto aplicado"
        sugerencias={PRODUCTOS}
        valor={productoAplicado}
        alCambiar={(v) => {
          setProductoAplicado(v);
          limpiar('productoAplicado');
        }}
        error={errores.productoAplicado}
        maximo={120}
      />
      <OpcionSugerida
        id="motivo"
        etiqueta="Enfermedad o motivo"
        sugerencias={MOTIVOS}
        valor={motivo}
        alCambiar={(v) => {
          setMotivo(v);
          limpiar('motivo');
        }}
        error={errores.motivo}
        maximo={200}
      />
      <Pulsador
        id="dosis"
        etiqueta="Dosis"
        ayuda="Mantenga presionado + o − para avanzar rápido."
        valor={dosis}
        alCambiar={(v) => {
          setDosis(v);
          limpiar('dosis');
        }}
        min={0}
        max={100_000}
        paso={1}
        pasoFino={0.5}
        decimales={2}
        {...(unidadDosis ? { unidad: ETIQUETAS.unidadDosis[unidadDosis] } : {})}
        error={errores.dosis}
        permitirTeclado
      />
      <GrupoOpciones
        id="unidadDosis"
        etiqueta="Unidad de la dosis"
        opciones={UNIDADES_DOSIS}
        etiquetas={ETIQUETAS.unidadDosis}
        valor={unidadDosis}
        alCambiar={(v) => {
          setUnidadDosis(v);
          limpiar('unidadDosis');
        }}
        error={errores.unidadDosis}
      />
      <Pulsador
        id="diasRetiro"
        etiqueta="Días de retiro antes de cosechar"
        ayuda="Deje 0 si el producto no exige retiro."
        valor={diasRetiro}
        alCambiar={setDiasRetiro}
        min={0}
        max={365}
        paso={1}
        unidad="días"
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

export default function PaginaSanidad() {
  return (
    <Suspense fallback={<PantallaCarga />}>
      <PaginaRegistro titulo="Sanidad y nutrición" Formulario={FormularioSanidad} />
    </Suspense>
  );
}
