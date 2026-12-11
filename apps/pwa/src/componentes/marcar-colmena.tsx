'use client';

import { esquemaColmenaCampo } from '@colmenapp/shared';
import { useRouter } from 'next/navigation';
import { type FormEvent, useId, useState } from 'react';
import { obtenerTokenAcceso } from '@/lib/api';
import { mostrarAviso } from '@/lib/avisos';
import { AltaColmenaInvalida, guardarAltaColmenaLocal } from '@/lib/bd-local';
import { sincronizar } from '@/lib/cola-sincronizacion';
import { useUbicacion } from '@/lib/gps';
import { VIBRACION, vibrar } from '@/lib/hapticos';
import { anotarDireccion } from '@/lib/navegacion';
import { nuevoUuid } from '@/lib/uuid';
import { Aviso } from './estado';
import { HojaInferior } from './hoja-inferior';
import { IconoMas } from './iconos';

/**
 * RF-01 · «En la primera visita se marca cada colmena con un código».
 *
 * El registrador da de alta la colmena en el apiario, sin señal, con el
 * código que acaba de rotular y la ubicación del GPS. Queda disponible al
 * instante para inspeccionarla y viaja al servidor antes que sus registros.
 */
export function MarcarColmena({
  apiarioId,
  apiarioNombre,
  variante = 'secundario',
}: {
  apiarioId: string;
  apiarioNombre: string;
  variante?: 'primario' | 'secundario';
}) {
  const [abierta, setAbierta] = useState(false);
  return (
    <>
      <button type="button" className={`boton boton--${variante}`} onClick={() => setAbierta(true)}>
        <IconoMas />
        Marcar colmena nueva
      </button>
      {abierta ? (
        <FormularioAlta
          apiarioId={apiarioId}
          apiarioNombre={apiarioNombre}
          alCerrar={() => setAbierta(false)}
        />
      ) : null}
    </>
  );
}

function FormularioAlta({
  apiarioId,
  apiarioNombre,
  alCerrar,
}: {
  apiarioId: string;
  apiarioNombre: string;
  alCerrar: () => void;
}) {
  const router = useRouter();
  // El GPS empieza a buscar al abrir la hoja, mientras se escribe el código.
  const ubicacion = useUbicacion();
  const [codigo, setCodigo] = useState('');
  const [notas, setNotas] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const idFormulario = useId();
  const idCodigo = useId();
  const idNotas = useId();

  const guardar = async (evento?: FormEvent) => {
    evento?.preventDefault();
    setError(null);
    const coordenadas =
      ubicacion.estado === 'lista' || ubicacion.estado === 'imprecisa'
        ? ubicacion.coordenadas
        : undefined;
    const resultado = esquemaColmenaCampo.safeParse({
      idCliente: nuevoUuid(),
      apiarioId,
      codigo,
      capturadoEn: new Date().toISOString(),
      ...(coordenadas ? { coordenadas } : {}),
      ...(notas.trim() ? { notas: notas.trim() } : {}),
    });
    if (!resultado.success) {
      setError(resultado.error.issues[0]?.message ?? 'Revise el código.');
      return;
    }

    setGuardando(true);
    try {
      const colmena = await guardarAltaColmenaLocal(resultado.data, apiarioNombre);
      vibrar(VIBRACION.guardado);
      void sincronizar(obtenerTokenAcceso);
      alCerrar();
      mostrarAviso(`Colmena ${colmena.codigo} marcada en ${apiarioNombre}`, {
        accion: {
          etiqueta: 'Inspeccionar',
          alActivar: () => {
            anotarDireccion('adelante');
            router.push(`/registro/diagnostico?colmena=${colmena.id}`);
          },
        },
      });
    } catch (e) {
      setError(
        e instanceof AltaColmenaInvalida
          ? e.message
          : 'No se pudo guardar en el teléfono. Revise que tenga espacio libre e intente de nuevo.',
      );
      setGuardando(false);
    }
  };

  const textoGps =
    ubicacion.estado === 'buscando'
      ? 'Buscando la ubicación…'
      : ubicacion.estado === 'no-disponible'
        ? 'Sin ubicación: la colmena se guarda igual.'
        : `Ubicación lista (± ${String(Math.round(ubicacion.coordenadas.precisionMetros ?? 0))} m)`;

  return (
    <HojaInferior
      abierta
      titulo="Marcar colmena nueva"
      alCerrar={alCerrar}
      acciones={
        <>
          <button
            type="submit"
            form={idFormulario}
            className="boton boton--primario"
            disabled={guardando}
          >
            {guardando ? 'Guardando…' : 'Guardar colmena'}
          </button>
          <button type="button" className="boton" onClick={alCerrar}>
            Cancelar
          </button>
        </>
      }
    >
      <form id={idFormulario} className="pila" onSubmit={(e) => void guardar(e)} noValidate>
        <p className="texto-suave">
          En {apiarioNombre}. Use el mismo código que rotuló en la caja.
        </p>
        <label className="etiqueta" htmlFor={idCodigo}>
          Código de la colmena
        </label>
        <input
          id={idCodigo}
          className="entrada"
          value={codigo}
          onChange={(e) => {
            setCodigo(e.target.value.toUpperCase());
            setError(null);
          }}
          maxLength={30}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          placeholder="Ej.: BO-014"
          required
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${idCodigo}-error` : undefined}
        />
        <label className="etiqueta" htmlFor={idNotas}>
          Nota (opcional)
        </label>
        <textarea
          id={idNotas}
          className="entrada"
          rows={2}
          maxLength={500}
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
          placeholder="Ej.: núcleo traído de El Roble"
        />
        <p className="texto-suave" role="status">
          {textoGps}
        </p>
        {error ? (
          <div id={`${idCodigo}-error`}>
            <Aviso tipo="error" rol="alert">
              <p>{error}</p>
            </Aviso>
          </div>
        ) : null}
      </form>
    </HojaInferior>
  );
}
