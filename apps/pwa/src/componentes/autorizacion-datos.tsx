'use client';

import { AUTORIZACION_DATOS } from '@colmenapp/shared';
import { useId, useState } from 'react';
import { ErrorApi } from '@/lib/api';
import { useEnLinea } from '@/lib/conexion';
import { useSesion } from '@/lib/sesion';
import { Aviso } from './estado';

/**
 * RNF-12 · Autorización para el tratamiento de datos personales
 * (Ley 1581 de 2012, art. 9): previa, expresa e informada.
 *
 * Se muestra tras ingresar a quien no ha aceptado la versión vigente. La API
 * bloquea las demás rutas hasta que acepte, así que esta pantalla no es una
 * cortesía de la interfaz sino el paso que la habilita.
 *
 * Sin señal no se puede aceptar. Para no frenar una jornada en el apiario, el
 * registrador puede seguir capturando: lo guardado queda en el teléfono y se
 * envía cuando acepte con conexión.
 */
export function PantallaAutorizacion({ alPosponer }: { alPosponer?: (() => void) | undefined }) {
  const { aceptarAutorizacion, cerrarSesion } = useSesion();
  const enLinea = useEnLinea();
  const [leida, setLeida] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const idCasilla = useId();

  const aceptar = async () => {
    setError(null);
    setEnviando(true);
    try {
      await aceptarAutorizacion();
    } catch (e) {
      setError(
        e instanceof ErrorApi
          ? e.message
          : 'No se pudo registrar la aceptación. Intente de nuevo en un momento.',
      );
      setEnviando(false);
    }
  };

  return (
    <main id="contenido" className="ingreso">
      <section className="ingreso__tarjeta pila" aria-labelledby="titulo-autorizacion">
        <h1 id="titulo-autorizacion">{AUTORIZACION_DATOS.titulo}</h1>
        <div className="pila pila--compacta">
          {AUTORIZACION_DATOS.parrafos.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>

        <label className="casilla" htmlFor={idCasilla}>
          <input
            id={idCasilla}
            type="checkbox"
            checked={leida}
            onChange={(e) => setLeida(e.target.checked)}
          />
          <span>Leí la autorización y acepto el tratamiento de mis datos personales.</span>
        </label>

        {!enLinea ? (
          <Aviso tipo="advertencia" titulo="Sin conexión">
            <p>
              Para aceptar necesita señal. Puede seguir registrando: lo que guarde queda en el
              teléfono y se envía cuando acepte.
            </p>
          </Aviso>
        ) : null}

        {error ? (
          <Aviso tipo="error" rol="alert">
            <p>{error}</p>
          </Aviso>
        ) : null}

        <button
          type="button"
          className="boton boton--primario"
          disabled={!leida || !enLinea || enviando}
          onClick={() => void aceptar()}
        >
          {enviando ? 'Guardando…' : 'Aceptar y continuar'}
        </button>
        {!enLinea && alPosponer ? (
          <button type="button" className="boton boton--secundario" onClick={alPosponer}>
            Seguir sin enviar
          </button>
        ) : null}
        <button type="button" className="boton" onClick={() => void cerrarSesion()}>
          No acepto, salir
        </button>
      </section>
    </main>
  );
}
