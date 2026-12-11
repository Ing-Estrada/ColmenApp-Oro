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
import { Esqueleto } from '@/componentes/esqueleto';
import { FormularioRegistro, PaginaRegistro, migasRegistro } from '@/componentes/marco-registro';
import { MarcoCampo } from '@/componentes/marco-campo';
import type { ColmenaLocal } from '@/lib/bd-local';
import { type EstadoBorrador, useBorrador } from '@/lib/borradores';
import { MOTIVOS_SANIDAD as MOTIVOS, PRODUCTOS_SANIDAD as PRODUCTOS } from '@/lib/opciones';

type Campo = 'productoAplicado' | 'motivo' | 'dosis' | 'unidadDosis';
type Errores = { [C in Campo]?: string | undefined };

interface ValoresSanidad {
  productoAplicado?: string;
  motivo?: string;
  dosis?: number;
  unidadDosis?: UnidadDosis;
  diasRetiro?: number;
  notas?: string;
}

function CamposSanidad({
  colmena,
  borrador,
  inicial,
}: {
  colmena: ColmenaLocal;
  borrador: EstadoBorrador;
  inicial: ValoresSanidad;
}) {
  const [productoAplicado, setProductoAplicado] = useState(inicial.productoAplicado ?? '');
  const [motivo, setMotivo] = useState(inicial.motivo ?? '');
  const [dosis, setDosis] = useState(inicial.dosis ?? 0);
  const [unidadDosis, setUnidadDosis] = useState<UnidadDosis | null>(inicial.unidadDosis ?? null);
  const [diasRetiro, setDiasRetiro] = useState(inicial.diasRetiro ?? 0);
  const [notas, setNotas] = useState(inicial.notas ?? '');
  const [errores, setErrores] = useState<Errores>({});

  const limpiar = (campo: Campo) => setErrores((p) => ({ ...p, [campo]: undefined }));

  // Solo lo que el apicultor tocó: un formulario intacto no deja borrador.
  const valores: ValoresSanidad = {
    ...(productoAplicado.trim() ? { productoAplicado } : {}),
    ...(motivo.trim() ? { motivo } : {}),
    ...(dosis > 0 ? { dosis } : {}),
    ...(unidadDosis ? { unidadDosis } : {}),
    ...(diasRetiro > 0 ? { diasRetiro } : {}),
    ...(notas.trim() ? { notas } : {}),
  };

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
      borrador={borrador}
      valores={valores as Record<string, unknown>}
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

/** RF-03 · Registro de sanidad y nutrición. */
function FormularioSanidad({ colmena }: { colmena: ColmenaLocal }) {
  const borrador = useBorrador(colmena.id, 'SANIDAD');
  if (borrador.cargado === undefined) {
    return (
      <MarcoCampo
        titulo="Sanidad y nutrición"
        migas={migasRegistro(colmena, 'Sanidad y nutrición')}
        listo={false}
      >
        <Esqueleto forma="formulario" />
      </MarcoCampo>
    );
  }
  return (
    <CamposSanidad
      colmena={colmena}
      borrador={borrador}
      inicial={(borrador.cargado?.valores ?? {}) as ValoresSanidad}
    />
  );
}

export default function PaginaSanidad() {
  return (
    <Suspense fallback={null}>
      <PaginaRegistro titulo="Sanidad y nutrición" Formulario={FormularioSanidad} />
    </Suspense>
  );
}
