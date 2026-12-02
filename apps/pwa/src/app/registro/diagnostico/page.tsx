'use client';

import {
  ESTADOS_CAMARA_CRIA,
  ETIQUETAS,
  type EstadoCamaraCria,
  NIVELES_RESERVA_MIEL,
  type NivelReservaMiel,
  POSTURAS,
  type Postura,
  TEMPERAMENTOS,
  type Temperamento,
} from '@colmenapp/shared';
import { Suspense, useEffect, useRef, useState } from 'react';
import { DictadoNotas, GrupoOpciones, Pulsador, SeleccionMultiple } from '@/componentes/campos';
import { PantallaCarga } from '@/componentes/estado';
import { FormularioRegistro, PaginaRegistro } from '@/componentes/marco-registro';
import { type ColmenaLocal, bdLocal } from '@/lib/bd-local';

/** Faltantes frecuentes: alimentan el cálculo de materiales (objetivo 1 del cliente). */
const FALTANTES = [
  'Cera estampada',
  'Cuadros',
  'Alza',
  'Tapa',
  'Piso',
  'Excluidor de reina',
  'Alimentador',
  'Reina',
  'Núcleo',
  'Vitaminas',
] as const;

type CampoObligatorio = 'estadoCamaraCria' | 'postura' | 'reservasMiel' | 'temperamento';
type Errores = { [C in CampoObligatorio]?: string | undefined };

/** RF-01 · Visita de diagnóstico. */
function FormularioDiagnostico({ colmena }: { colmena: ColmenaLocal }) {
  const [estadoCamaraCria, setEstadoCamaraCria] = useState<EstadoCamaraCria | null>(null);
  const [numeroCuadros, setNumeroCuadros] = useState(10);
  const [postura, setPostura] = useState<Postura | null>(null);
  const [reservasMiel, setReservasMiel] = useState<NivelReservaMiel | null>(null);
  const [temperamento, setTemperamento] = useState<Temperamento | null>(null);
  const [faltantes, setFaltantes] = useState<string[]>([]);
  const [notas, setNotas] = useState('');
  const [errores, setErrores] = useState<Errores>({});
  const cuadrosTocados = useRef(false);

  // Parte del último número de cuadros conocido de esta colmena: casi siempre
  // es el mismo o difiere en uno, y ahorra toques (RNF-11, < 90 s por colmena).
  useEffect(() => {
    void bdLocal.registros
      .filter((r) => r.datos.colmenaId === colmena.id && r.datos.tipo === 'DIAGNOSTICO')
      .toArray()
      .then((lista) => {
        const ultimo = lista.sort((a, b) => b.creadoEn - a.creadoEn)[0];
        if (ultimo?.datos.tipo === 'DIAGNOSTICO' && !cuadrosTocados.current) {
          setNumeroCuadros(ultimo.datos.numeroCuadros);
        }
      });
  }, [colmena.id]);

  const limpiar = (campo: CampoObligatorio) =>
    setErrores((previos) => ({ ...previos, [campo]: undefined }));

  const construir = () => {
    const e: Errores = {};
    if (!estadoCamaraCria) e.estadoCamaraCria = 'Toque el estado de la cámara de cría.';
    if (!postura) e.postura = 'Toque el tipo de postura que observó.';
    if (!reservasMiel) e.reservasMiel = 'Toque el nivel de reservas de miel.';
    if (!temperamento) e.temperamento = 'Toque el temperamento de la colonia.';
    setErrores(e);
    if (!estadoCamaraCria || !postura || !reservasMiel || !temperamento) return null;

    return {
      estadoCamaraCria,
      numeroCuadros,
      postura,
      reservasMiel,
      temperamento,
      ...(faltantes.length ? { faltantes } : {}),
      ...(notas.trim() ? { notas: notas.trim() } : {}),
    };
  };

  return (
    <FormularioRegistro
      tipo="DIAGNOSTICO"
      titulo="Diagnóstico"
      colmena={colmena}
      construir={construir}
      datosFaltantes={Object.values(errores).filter(Boolean).length}
    >
      <GrupoOpciones
        id="estadoCamaraCria"
        etiqueta="Estado de la cámara de cría"
        opciones={ESTADOS_CAMARA_CRIA}
        etiquetas={ETIQUETAS.estadoCamaraCria}
        valor={estadoCamaraCria}
        alCambiar={(v) => {
          setEstadoCamaraCria(v);
          limpiar('estadoCamaraCria');
        }}
        error={errores.estadoCamaraCria}
        dosColumnas
      />
      <Pulsador
        id="numeroCuadros"
        etiqueta="Número de cuadros"
        valor={numeroCuadros}
        alCambiar={(v) => {
          cuadrosTocados.current = true;
          setNumeroCuadros(v);
        }}
        min={0}
        max={40}
        paso={1}
        unidad="cuadros"
      />
      <GrupoOpciones
        id="postura"
        etiqueta="Postura"
        opciones={POSTURAS}
        etiquetas={ETIQUETAS.postura}
        valor={postura}
        alCambiar={(v) => {
          setPostura(v);
          limpiar('postura');
        }}
        error={errores.postura}
        dosColumnas
      />
      <GrupoOpciones
        id="reservasMiel"
        etiqueta="Reservas de miel"
        opciones={NIVELES_RESERVA_MIEL}
        etiquetas={ETIQUETAS.nivelReservaMiel}
        valor={reservasMiel}
        alCambiar={(v) => {
          setReservasMiel(v);
          limpiar('reservasMiel');
        }}
        error={errores.reservasMiel}
        dosColumnas
      />
      <GrupoOpciones
        id="temperamento"
        etiqueta="Temperamento de la colonia"
        opciones={TEMPERAMENTOS}
        etiquetas={ETIQUETAS.temperamento}
        valor={temperamento}
        alCambiar={(v) => {
          setTemperamento(v);
          limpiar('temperamento');
        }}
        error={errores.temperamento}
      />
      <SeleccionMultiple
        id="faltantes"
        etiqueta="¿Qué le falta a la colmena?"
        ayuda="Opcional. Toque todo lo que haga falta llevar en la próxima visita."
        opciones={FALTANTES}
        valores={faltantes}
        alCambiar={setFaltantes}
      />
      <DictadoNotas
        id="notas"
        etiqueta="Notas"
        ayuda="Opcional."
        valor={notas}
        alCambiar={setNotas}
        maximo={2_000}
      />
    </FormularioRegistro>
  );
}

export default function PaginaDiagnostico() {
  return (
    <Suspense fallback={<PantallaCarga />}>
      <PaginaRegistro titulo="Diagnóstico" Formulario={FormularioDiagnostico} />
    </Suspense>
  );
}
