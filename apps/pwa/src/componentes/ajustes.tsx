'use client';

import { useLiveQuery } from 'dexie-react-hooks';
import { useState, useSyncExternalStore } from 'react';
import { contarCola } from '@/lib/bd-local';
import {
  type Movimiento,
  PREFERENCIAS_INICIALES,
  type Tema,
  guardarPreferencias,
  preferenciasActuales,
  suscribirPreferencias,
} from '@/lib/preferencias';
import { useSesion } from '@/lib/sesion';
import { GrupoOpciones } from './campos';
import { HojaInferior } from './hoja-inferior';
import { IconoSalir, IconoSol } from './iconos';

const TEMAS = ['claro', 'alto-contraste', 'oscuro'] as const satisfies readonly Tema[];
const ETIQUETAS_TEMA: Record<Tema, string> = {
  claro: 'Claro de campo',
  'alto-contraste': 'Alto contraste (sol fuerte)',
  oscuro: 'Oscuro (de noche)',
};

const MOVIMIENTOS = ['automatico', 'reducido'] as const satisfies readonly Movimiento[];
const ETIQUETAS_MOVIMIENTO: Record<Movimiento, string> = {
  automatico: 'Automático',
  reducido: 'Reducido',
};

const VIBRACIONES = ['si', 'no'] as const;

/**
 * Ajustes de este dispositivo (especificación §3 y §4): tema, movimiento y
 * vibración. Viven aquí y no en la franja superior, que queda reservada a la
 * orientación y al estado de envío.
 */
export function Ajustes() {
  const p = useSyncExternalStore(
    suscribirPreferencias,
    preferenciasActuales,
    () => PREFERENCIAS_INICIALES,
  );

  return (
    <section className="tarjeta pila" aria-labelledby="titulo-ajustes">
      <h2 id="titulo-ajustes" className="fila fila--compacta">
        <IconoSol />
        Ajustes de este teléfono
      </h2>
      <GrupoOpciones
        id="ajuste-tema"
        etiqueta="Tema"
        ayuda="El claro de campo tiene el contraste más alto para el sol; el oscuro es para revisar de noche."
        opciones={TEMAS}
        etiquetas={ETIQUETAS_TEMA}
        valor={p.tema}
        alCambiar={(tema) => guardarPreferencias({ ...p, tema })}
      />
      <GrupoOpciones
        id="ajuste-movimiento"
        etiqueta="Movimiento de la interfaz"
        ayuda="Automático sigue la preferencia del sistema y se reduce solo en teléfonos lentos."
        opciones={MOVIMIENTOS}
        etiquetas={ETIQUETAS_MOVIMIENTO}
        valor={p.movimiento}
        alCambiar={(movimiento) => guardarPreferencias({ ...p, movimiento })}
        dosColumnas
      />
      <GrupoOpciones
        id="ajuste-vibracion"
        etiqueta="Vibrar al confirmar"
        ayuda="Con guantes, la vibración avisa que el toque entró."
        opciones={VIBRACIONES}
        etiquetas={{ si: 'Sí', no: 'No' }}
        valor={p.vibracion ? 'si' : 'no'}
        alCambiar={(v) => guardarPreferencias({ ...p, vibracion: v === 'si' })}
        dosColumnas
      />
    </section>
  );
}

/**
 * Cerrar sesión en este dispositivo, con confirmación en una hoja inferior.
 * Los registros sin enviar no se borran: se envían tras el próximo ingreso.
 */
export function CerrarSesion() {
  const { cerrarSesion } = useSesion();
  const [abierta, setAbierta] = useState(false);
  const cola = useLiveQuery(contarCola, []);
  const pendientes = (cola?.porEnviar ?? 0) + (cola?.revision ?? 0);

  return (
    <>
      <button type="button" className="boton boton--secundario" onClick={() => setAbierta(true)}>
        <IconoSalir />
        Cerrar sesión
      </button>
      <HojaInferior
        abierta={abierta}
        titulo="¿Cerrar sesión en este teléfono?"
        alCerrar={() => setAbierta(false)}
        acciones={
          <>
            <button
              type="button"
              className="boton boton--primario"
              onClick={() => setAbierta(false)}
            >
              Seguir con la sesión abierta
            </button>
            <button
              type="button"
              className="boton boton--secundario boton--peligro"
              onClick={() => void cerrarSesion()}
            >
              Sí, cerrar sesión
            </button>
          </>
        }
      >
        <p>
          {pendientes > 0
            ? `Hay ${String(pendientes)} registros sin enviar. No se borran: se enviarán cuando alguien vuelva a ingresar en este teléfono.`
            : 'Para volver a registrar necesitará su usuario y contraseña.'}
        </p>
      </HojaInferior>
    </>
  );
}
