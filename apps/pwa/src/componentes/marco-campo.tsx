'use client';

import { type ReactNode, useEffect, useLayoutEffect, useRef } from 'react';
import { useEnLinea } from '@/lib/conexion';
import {
  type Direccion,
  claseDeEntrada,
  desplazamientoGuardado,
  tomarDireccion,
} from '@/lib/navegacion';
import { AvisoTemporalVisible } from './aviso-temporal';
import { EstadoEnvio } from './estado-envio';
import { type DatosIdentidad, IdentidadColmena } from './identidad';
import { IconoSinRed, TAMANO_ICONO } from './iconos';
import { type Miga, Migas } from './migas';
import { NavegacionInferior } from './navegacion-inferior';

// En el servidor useLayoutEffect avisa; el efecto solo importa en el navegador.
const useEfectoDeDiseno = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** La primera pantalla de la sesión llega pintada del servidor: no se anima. */
let esPrimeraPantalla = true;

/**
 * Marco de toda pantalla de campo (docs/12 y docs/13, sección 1).
 *
 * - Franja superior fija: volver, migas y estado de envío; debajo, cuando se
 *   trabaja sobre una colmena, su identidad; y sin red, el aviso persistente.
 * - Pie fijo en la zona del pulgar: la barra de acción de un formulario, o la
 *   acción principal de la pantalla sobre la navegación inferior.
 * - El contenido entra con la dirección de la navegación y, al volver a un
 *   nivel, recupera el desplazamiento que tenía.
 */
export function MarcoCampo({
  titulo,
  migas,
  identidad,
  barra,
  accionFija,
  navegacion = false,
  alPie = false,
  listo = true,
  interceptarSalida,
  children,
}: {
  /** Título de la pestaña y del encabezado para lectores de pantalla. */
  titulo: string;
  migas: readonly Miga[];
  identidad?: DatosIdentidad;
  /** Barra de acción de un formulario: ocupa el pie y oculta la navegación. */
  barra?: ReactNode;
  /** Acción principal de la pantalla, fija sobre la navegación inferior. */
  accionFija?: ReactNode;
  navegacion?: boolean;
  /** Apoya el contenido abajo, en la zona del pulgar (tareas lineales). */
  alPie?: boolean;
  /** `true` cuando los datos ya están: entonces se restaura el desplazamiento. */
  listo?: boolean;
  interceptarSalida?: (destino: string) => boolean;
  children: ReactNode;
}) {
  const enLinea = useEnLinea();
  const pie = useRef<HTMLDivElement>(null);
  const principal = useRef<HTMLElement>(null);
  const direccion = useRef<Direccion>('lateral');
  const restaurado = useRef(false);

  // La transición de entrada se aplica antes del primer pintado de una
  // navegación interna. En la carga inicial no: el HTML ya llegó pintado del
  // servidor y animarlo sería un parpadeo.
  useEfectoDeDiseno(() => {
    direccion.current = tomarDireccion();
    if (esPrimeraPantalla) {
      esPrimeraPantalla = false;
      return;
    }
    const clase = claseDeEntrada(direccion.current);
    if (clase) principal.current?.classList.add(clase);
  }, []);

  useEffect(() => {
    document.title = `${titulo} · ColmenApp Oro`;
  }, [titulo]);

  // El alto del pie fijo se publica como --alto-pie: el contenido deja ese
  // espacio y los avisos temporales se apoyan justo encima.
  useEfectoDeDiseno(() => {
    const raiz = document.documentElement;
    const el = pie.current;
    if (!el) {
      raiz.style.setProperty('--alto-pie', '0px');
      return;
    }
    const medir = () => raiz.style.setProperty('--alto-pie', `${String(el.offsetHeight)}px`);
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    return () => {
      observador.disconnect();
      raiz.style.setProperty('--alto-pie', '0px');
    };
  }, [barra !== undefined, accionFija !== undefined, navegacion]);

  // Al volver a un nivel (miga, volver o gesto del sistema) se restaura el
  // desplazamiento cuando el contenido ya está, no antes: los datos llegan del
  // almacenamiento local un instante después del primer pintado.
  useEffect(() => {
    if (!listo || restaurado.current) return;
    restaurado.current = true;
    if (direccion.current !== 'atras') return;
    const y = desplazamientoGuardado();
    if (y > 0) window.scrollTo({ top: y });
  }, [listo]);

  const conPie = barra !== undefined || accionFija !== undefined || navegacion;

  return (
    <div className={`marco${conPie ? ' marco--con-pie' : ''}`}>
      <header className="marco__cabecera">
        <div className="marco__barra">
          <div className="marco__barra-interior">
            <Migas migas={migas} {...(interceptarSalida ? { interceptarSalida } : {})} />
            <EstadoEnvio />
          </div>
        </div>
        {identidad ? <IdentidadColmena {...identidad} /> : null}
        {!enLinea ? (
          <div className="aviso-sin-red" role="status">
            <div className="aviso-sin-red__interior">
              <IconoSinRed tamano={TAMANO_ICONO.s} />
              Sin conexión · los datos se guardan en el dispositivo
            </div>
          </div>
        ) : null}
      </header>

      <main
        id="contenido"
        ref={principal}
        className={`marco__principal${alPie ? ' marco__principal--al-pie' : ''}`}
      >
        <h1 className="solo-lectores">{titulo}</h1>
        {children}
      </main>

      {conPie ? (
        <div className="marco__pie" ref={pie}>
          <div className="marco__pie-interior">
            {barra ?? null}
            {accionFija ? <div className="barra-accion">{accionFija}</div> : null}
            {navegacion && barra === undefined ? <NavegacionInferior /> : null}
          </div>
        </div>
      ) : null}

      <AvisoTemporalVisible />
    </div>
  );
}
