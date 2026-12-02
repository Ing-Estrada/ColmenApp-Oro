'use client';

import { ETIQUETAS, esquemaCambiarContrasena } from '@colmenapp/shared';
import { type FormEvent, useState } from 'react';
import { ErrorApi, cambiarContrasenaApi, erroresPorCampo } from '@/lib/api';
import { useSesion } from '@/lib/sesion';
import { useEnLinea } from './encabezado';
import { Aviso } from './estado';

type Campo = 'contrasenaActual' | 'contrasenaNueva' | 'confirmacion';

function CampoContrasena({
  id,
  etiqueta,
  valor,
  alCambiar,
  visible,
  autocompletar,
  error,
  ayuda,
}: {
  id: string;
  etiqueta: string;
  valor: string;
  alCambiar: (v: string) => void;
  visible: boolean;
  autocompletar: 'current-password' | 'new-password';
  error: string | undefined;
  ayuda?: string;
}) {
  const describe = [ayuda ? `${id}-ayuda` : '', error ? `${id}-error` : ''].filter(Boolean);
  return (
    <div className="etiqueta">
      <label htmlFor={id}>{etiqueta}</label>
      {ayuda ? (
        <p id={`${id}-ayuda`} className="campo__ayuda">
          {ayuda}
        </p>
      ) : null}
      <input
        id={id}
        className="entrada"
        type={visible ? 'text' : 'password'}
        value={valor}
        onChange={(e) => alCambiar(e.target.value)}
        autoComplete={autocompletar}
        aria-invalid={error ? true : undefined}
        aria-describedby={describe.length ? describe.join(' ') : undefined}
        required
      />
      {error ? (
        <p id={`${id}-error`} className="campo__error">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/**
 * «Mi cuenta» (RF-15): datos del usuario y cambio de la propia contraseña.
 * Al cambiarla se cierran las sesiones en los demás dispositivos; en este
 * se sigue trabajando sin volver a ingresar.
 */
export function MiCuenta() {
  const { usuario } = useSesion();
  const enLinea = useEnLinea();
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [visible, setVisible] = useState(false);
  const [errores, setErrores] = useState<Partial<Record<Campo, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const enviar = async (evento: FormEvent) => {
    evento.preventDefault();
    setError(null);
    setExito(false);

    const e: Partial<Record<Campo, string>> = {};
    const analisis = esquemaCambiarContrasena.safeParse({
      contrasenaActual: actual,
      contrasenaNueva: nueva,
    });
    if (!analisis.success) {
      for (const problema of analisis.error.issues) {
        const campo = problema.path[0] as Campo | undefined;
        if (campo && !e[campo]) e[campo] = problema.message;
      }
    }
    if (!actual) e.contrasenaActual = 'Escriba su contraseña actual.';
    if (nueva !== confirmacion) e.confirmacion = 'Las dos contraseñas nuevas no coinciden.';
    setErrores(e);
    if (Object.keys(e).length > 0) return;

    setGuardando(true);
    try {
      await cambiarContrasenaApi(actual, nueva);
      setActual('');
      setNueva('');
      setConfirmacion('');
      setExito(true);
    } catch (err) {
      const porCampo = erroresPorCampo(err);
      if (porCampo['contrasenaActual'] || porCampo['contrasenaNueva']) {
        setErrores({
          ...(porCampo['contrasenaActual'] ? { contrasenaActual: porCampo['contrasenaActual'] } : {}),
          ...(porCampo['contrasenaNueva'] ? { contrasenaNueva: porCampo['contrasenaNueva'] } : {}),
        });
      } else {
        setError(err instanceof ErrorApi ? err.message : 'No se pudo cambiar la contraseña.');
      }
    } finally {
      setGuardando(false);
    }
  };

  if (!usuario) return null;

  return (
    <div className="pila" style={{ gap: 24, maxWidth: 560 }}>
      <section className="tarjeta pila" aria-labelledby="titulo-datos" style={{ gap: 6 }}>
        <h2 id="titulo-datos">Sus datos</h2>
        <p>
          <strong>{usuario.nombreCompleto}</strong>
        </p>
        <p className="texto-suave">
          Usuario: {usuario.usuario} · {ETIQUETAS.rol[usuario.rol]}
        </p>
        <p className="texto-suave">
          Para cambiar su nombre o teléfono, pídaselo al administrador.
        </p>
      </section>

      <form className="tarjeta pila" onSubmit={(e) => void enviar(e)} noValidate>
        <h2>Cambiar contraseña</h2>
        {!enLinea ? (
          <Aviso tipo="info">
            <p>Necesita conexión a internet para cambiar la contraseña.</p>
          </Aviso>
        ) : null}
        <CampoContrasena
          id="contrasena-actual"
          etiqueta="Contraseña actual"
          valor={actual}
          alCambiar={setActual}
          visible={visible}
          autocompletar="current-password"
          error={errores.contrasenaActual}
        />
        <CampoContrasena
          id="contrasena-nueva"
          etiqueta="Contraseña nueva"
          ayuda="Al menos 12 caracteres. Una frase que recuerde sirve, por ejemplo «colmenas del jardín 2026»."
          valor={nueva}
          alCambiar={setNueva}
          visible={visible}
          autocompletar="new-password"
          error={errores.contrasenaNueva}
        />
        <CampoContrasena
          id="contrasena-confirmacion"
          etiqueta="Repita la contraseña nueva"
          valor={confirmacion}
          alCambiar={setConfirmacion}
          visible={visible}
          autocompletar="new-password"
          error={errores.confirmacion}
        />
        <label className="casilla">
          <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} />
          Mostrar las contraseñas
        </label>
        <div>
          <button
            type="submit"
            className="boton boton--primario"
            disabled={guardando || !enLinea}
          >
            {guardando ? 'Cambiando…' : 'Cambiar contraseña'}
          </button>
        </div>
      </form>

      {error ? (
        <Aviso tipo="error" rol="alert">
          <p>{error}</p>
        </Aviso>
      ) : null}
      {exito ? (
        <div role="status">
          <Aviso tipo="exito" titulo="Contraseña cambiada">
            <p>Se cerró la sesión en los demás dispositivos. En este puede seguir trabajando.</p>
          </Aviso>
        </div>
      ) : null}
    </div>
  );
}
