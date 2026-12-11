'use client';

import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { formatearNumero } from '@/lib/formato';
import { vibrar } from '@/lib/hapticos';
import { IconoCheck, IconoMicrofono, IconoTriangulo, TAMANO_ICONO } from './iconos';

/**
 * Controles de captura en campo (guía, sección 4).
 *
 * Ningún dato obligatorio se escribe: se toca. Los objetivos táctiles miden
 * al menos 56 px con 12 px de separación porque el guante de cuero reduce la
 * precisión del toque.
 */

function MensajeError({ id, error }: { id: string; error: string | undefined }) {
  if (!error) return null;
  return (
    <p id={id} className="campo__error">
      <IconoTriangulo tamano={TAMANO_ICONO.s} />
      {error}
    </p>
  );
}

function Campo({
  id,
  etiqueta,
  ayuda,
  error,
  children,
}: {
  id: string;
  etiqueta: string;
  ayuda?: string | undefined;
  error?: string | undefined;
  children: ReactNode;
}) {
  return (
    <section
      id={`campo-${id}`}
      className={`campo${error ? ' campo--con-error' : ''}`}
      aria-labelledby={`${id}-etiqueta`}
    >
      <h2 id={`${id}-etiqueta`} className="campo__etiqueta">
        {etiqueta}
      </h2>
      {ayuda ? <p className="campo__ayuda">{ayuda}</p> : null}
      {children}
      <MensajeError id={`${id}-error`} error={error} />
    </section>
  );
}

// ─── Selección única ────────────────────────────────────────────────────

interface PropsGrupoOpciones<T extends string> {
  id: string;
  etiqueta: string;
  opciones: readonly T[];
  etiquetas: Record<T, string>;
  valor: T | null;
  alCambiar: (valor: T) => void;
  error?: string | undefined;
  ayuda?: string | undefined;
  dosColumnas?: boolean;
  /**
   * Ícono por opción (especificación §2: «etiquetadas con texto e ícono»). Con
   * íconos, cada opción muestra el ícono arriba y el texto abajo.
   */
  iconos?: Partial<Record<T, ReactNode>>;
}

/**
 * Grupo de opciones con semántica de radio: operable por toque y también con
 * las flechas del teclado (WCAG 2.1.1), con foco itinerante.
 */
export function GrupoOpciones<T extends string>({
  id,
  etiqueta,
  opciones,
  etiquetas,
  valor,
  alCambiar,
  error,
  ayuda,
  dosColumnas,
  iconos,
}: PropsGrupoOpciones<T>) {
  const contenedor = useRef<HTMLDivElement>(null);
  const indiceEnfocable = Math.max(0, valor ? opciones.indexOf(valor) : 0);

  const alTeclear = (evento: KeyboardEvent<HTMLButtonElement>, indice: number) => {
    const avance =
      evento.key === 'ArrowRight' || evento.key === 'ArrowDown'
        ? 1
        : evento.key === 'ArrowLeft' || evento.key === 'ArrowUp'
          ? -1
          : 0;
    if (!avance) return;
    evento.preventDefault();
    const siguiente = (indice + avance + opciones.length) % opciones.length;
    const opcion = opciones[siguiente];
    if (opcion === undefined) return;
    vibrar();
    alCambiar(opcion);
    contenedor.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[siguiente]?.focus();
  };

  return (
    <Campo id={id} etiqueta={etiqueta} ayuda={ayuda} error={error}>
      <div
        ref={contenedor}
        role="radiogroup"
        aria-labelledby={`${id}-etiqueta`}
        aria-describedby={error ? `${id}-error` : undefined}
        aria-invalid={error ? true : undefined}
        className={`opciones${dosColumnas ? ' opciones--dos' : ''}`}
      >
        {opciones.map((opcion, indice) => (
          <button
            key={opcion}
            type="button"
            role="radio"
            aria-checked={valor === opcion}
            tabIndex={indice === indiceEnfocable ? 0 : -1}
            className={`opcion${iconos ? ' opcion--con-icono' : ''}`}
            onClick={() => {
              vibrar();
              alCambiar(opcion);
            }}
            onKeyDown={(e) => alTeclear(e, indice)}
          >
            <span className="opcion__marca">
              <IconoCheck tamano={TAMANO_ICONO.m} />
            </span>
            {iconos?.[opcion] ? <span className="opcion__icono">{iconos[opcion]}</span> : null}
            {etiquetas[opcion]}
          </button>
        ))}
      </div>
    </Campo>
  );
}

// ─── Selección múltiple ─────────────────────────────────────────────────

export function SeleccionMultiple({
  id,
  etiqueta,
  ayuda,
  opciones,
  valores,
  alCambiar,
}: {
  id: string;
  etiqueta: string;
  ayuda?: string;
  opciones: readonly string[];
  valores: string[];
  alCambiar: (valores: string[]) => void;
}) {
  const alternar = (opcion: string) =>
    alCambiar(
      valores.includes(opcion) ? valores.filter((v) => v !== opcion) : [...valores, opcion],
    );

  return (
    <Campo id={id} etiqueta={etiqueta} ayuda={ayuda}>
      <div className="opciones" role="group" aria-labelledby={`${id}-etiqueta`}>
        {opciones.map((opcion) => (
          <button
            key={opcion}
            type="button"
            className="opcion"
            aria-pressed={valores.includes(opcion)}
            onClick={() => {
              vibrar();
              alternar(opcion);
            }}
          >
            <span className="opcion__marca">
              <IconoCheck tamano={TAMANO_ICONO.m} />
            </span>
            {opcion}
          </button>
        ))}
      </div>
    </Campo>
  );
}

// ─── Pulsador numérico ──────────────────────────────────────────────────

/**
 * Botón que repite su acción mientras se mantiene presionado: con guantes,
 * sostener es más fácil y preciso que tocar veinte veces.
 */
function BotonRepetible({
  alPulsar,
  deshabilitado,
  etiqueta,
  className,
  children,
}: {
  alPulsar: () => void;
  deshabilitado: boolean;
  etiqueta: string;
  className: string;
  children: ReactNode;
}) {
  const accion = useRef(alPulsar);
  accion.current = alPulsar;
  const espera = useRef<number | null>(null);
  const repeticion = useRef<number | null>(null);
  const repitio = useRef(false);

  const detener = () => {
    if (espera.current !== null) window.clearTimeout(espera.current);
    if (repeticion.current !== null) window.clearInterval(repeticion.current);
    espera.current = null;
    repeticion.current = null;
  };

  useEffect(() => detener, []);
  useEffect(() => {
    if (deshabilitado) detener();
  }, [deshabilitado]);

  return (
    <button
      type="button"
      className={className}
      aria-label={etiqueta}
      disabled={deshabilitado}
      onPointerDown={() => {
        repitio.current = false;
        detener();
        // Una vibración por pulsación, no una por repetición.
        vibrar();
        espera.current = window.setTimeout(() => {
          repitio.current = true;
          repeticion.current = window.setInterval(() => accion.current(), 110);
        }, 450);
      }}
      onPointerUp={detener}
      onPointerLeave={detener}
      onPointerCancel={detener}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        // Si hubo repetición, el clic final no suma una vez más.
        if (!repitio.current) accion.current();
        repitio.current = false;
      }}
    >
      {children}
    </button>
  );
}

export function Pulsador({
  id,
  etiqueta,
  ayuda,
  valor,
  alCambiar,
  min,
  max,
  paso,
  pasoFino,
  unidad,
  decimales = 0,
  error,
  permitirTeclado,
}: {
  id: string;
  etiqueta: string;
  ayuda?: string | undefined;
  valor: number;
  alCambiar: (valor: number) => void;
  min: number;
  max: number;
  paso: number;
  pasoFino?: number;
  unidad?: string;
  decimales?: number;
  error?: string | undefined;
  /** Ofrece escribir el valor, como alternativa para cifras con decimales. */
  permitirTeclado?: boolean;
}) {
  const [escribiendo, setEscribiendo] = useState(false);
  const [texto, setTexto] = useState('');
  const factor = 10 ** decimales;
  const ajustar = (delta: number) => {
    const nuevo = Math.round((valor + delta) * factor) / factor;
    alCambiar(Math.min(max, Math.max(min, nuevo)));
  };
  const fmt = (n: number) => formatearNumero(n);

  return (
    <Campo id={id} etiqueta={etiqueta} ayuda={ayuda} error={error}>
      <div className="pulsador" role="group" aria-labelledby={`${id}-etiqueta`}>
        <BotonRepetible
          className="pulsador__boton"
          etiqueta={`Restar ${fmt(paso)}`}
          deshabilitado={valor <= min}
          alPulsar={() => ajustar(-paso)}
        >
          −
        </BotonRepetible>
        <output className="pulsador__valor" aria-live="polite" id={`${id}-valor`}>
          {fmt(valor)}
          {unidad ? <span className="pulsador__unidad">{unidad}</span> : null}
        </output>
        <BotonRepetible
          className="pulsador__boton"
          etiqueta={`Sumar ${fmt(paso)}`}
          deshabilitado={valor >= max}
          alPulsar={() => ajustar(paso)}
        >
          +
        </BotonRepetible>
      </div>
      {pasoFino ? (
        <div className="pulsador-fino">
          <BotonRepetible
            className="boton"
            etiqueta={`Restar ${fmt(pasoFino)}`}
            deshabilitado={valor <= min}
            alPulsar={() => ajustar(-pasoFino)}
          >
            − {fmt(pasoFino)}
          </BotonRepetible>
          <BotonRepetible
            className="boton"
            etiqueta={`Sumar ${fmt(pasoFino)}`}
            deshabilitado={valor >= max}
            alPulsar={() => ajustar(pasoFino)}
          >
            + {fmt(pasoFino)}
          </BotonRepetible>
        </div>
      ) : null}
      {permitirTeclado ? (
        escribiendo ? (
          <div className="fila">
            <label className="solo-lectores" htmlFor={`${id}-texto`}>
              Escriba {etiqueta.toLowerCase()}
            </label>
            <input
              id={`${id}-texto`}
              className="entrada crece"
              inputMode="decimal"
              autoComplete="off"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder={`Ej.: ${fmt(min + paso * 3)}`}
            />
            <button
              type="button"
              className="boton"
              onClick={() => {
                const numero = Number(texto.replace(',', '.'));
                if (Number.isFinite(numero)) {
                  alCambiar(Math.min(max, Math.max(min, Math.round(numero * factor) / factor)));
                }
                setEscribiendo(false);
              }}
            >
              Listo
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="boton"
            onClick={() => {
              setTexto(valor ? String(valor).replace('.', ',') : '');
              setEscribiendo(true);
            }}
          >
            Escribir la cifra
          </button>
        )
      ) : null}
    </Campo>
  );
}

// ─── Opción sugerida con «Otro» ─────────────────────────────────────────

const PREFIJO_RECIENTES = 'colmenapp:recientes:';

function leerRecientes(id: string): string[] {
  try {
    const crudo = localStorage.getItem(PREFIJO_RECIENTES + id);
    return crudo ? (JSON.parse(crudo) as string[]) : [];
  } catch {
    return [];
  }
}

/** Recuerda los valores escritos a mano para ofrecerlos como opción la próxima vez. */
export function recordarValor(id: string, valor: string, sugerencias: readonly string[]): void {
  if (!valor || sugerencias.includes(valor)) return;
  try {
    const recientes = [valor, ...leerRecientes(id).filter((v) => v !== valor)].slice(0, 6);
    localStorage.setItem(PREFIJO_RECIENTES + id, JSON.stringify(recientes));
  } catch {
    // Sin almacenamiento: solo se pierde la comodidad.
  }
}

/**
 * Para datos que el esquema guarda como texto (producto aplicado, motivo):
 * se ofrecen las opciones frecuentes para tocar y «Otro» para escribir.
 */
export function OpcionSugerida({
  id,
  etiqueta,
  ayuda,
  sugerencias,
  valor,
  alCambiar,
  error,
  maximo,
}: {
  id: string;
  etiqueta: string;
  ayuda?: string;
  sugerencias: readonly string[];
  valor: string;
  alCambiar: (valor: string) => void;
  error?: string | undefined;
  maximo: number;
}) {
  const [recientes, setRecientes] = useState<string[]>([]);
  const [otro, setOtro] = useState(false);

  useEffect(() => setRecientes(leerRecientes(id)), [id]);

  const opciones = [...sugerencias, ...recientes.filter((r) => !sugerencias.includes(r))];
  const esOtro = otro || (valor !== '' && !opciones.includes(valor));

  return (
    <Campo id={id} etiqueta={etiqueta} ayuda={ayuda} error={error}>
      <div
        className="opciones"
        role="radiogroup"
        aria-labelledby={`${id}-etiqueta`}
        aria-describedby={error ? `${id}-error` : undefined}
      >
        {opciones.map((opcion) => (
          <button
            key={opcion}
            type="button"
            role="radio"
            aria-checked={!esOtro && valor === opcion}
            className="opcion"
            onClick={() => {
              setOtro(false);
              alCambiar(opcion);
            }}
          >
            <span className="opcion__marca">
              <IconoCheck tamano={TAMANO_ICONO.m} />
            </span>
            {opcion}
          </button>
        ))}
        <button
          type="button"
          role="radio"
          aria-checked={esOtro}
          className="opcion"
          onClick={() => {
            setOtro(true);
            if (opciones.includes(valor)) alCambiar('');
          }}
        >
          <span className="opcion__marca">
            <IconoCheck tamano={TAMANO_ICONO.m} />
          </span>
          Otro
        </button>
      </div>
      {esOtro ? (
        <>
          <label className="solo-lectores" htmlFor={`${id}-otro`}>
            {etiqueta}: escriba cuál
          </label>
          <input
            id={`${id}-otro`}
            className="entrada"
            value={valor}
            maxLength={maximo}
            autoComplete="off"
            placeholder="Escriba cuál"
            onChange={(e) => alCambiar(e.target.value)}
          />
        </>
      ) : null}
    </Campo>
  );
}

// ─── Notas por voz (guía, sección 4.3) ──────────────────────────────────

interface ResultadoVoz {
  readonly isFinal: boolean;
  readonly 0: { readonly transcript: string };
}
interface EventoVoz {
  readonly resultIndex: number;
  readonly results: ArrayLike<ResultadoVoz>;
}
interface ReconocimientoVoz {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((evento: EventoVoz) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start(): void;
  stop(): void;
}
type ConstructorVoz = new () => ReconocimientoVoz;

function obtenerReconocimiento(): ConstructorVoz | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: ConstructorVoz;
    webkitSpeechRecognition?: ConstructorVoz;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/**
 * Notas opcionales con dictado. Es la única vía realista de capturar texto
 * libre con guantes; sin soporte del navegador, queda el teclado.
 */
export function DictadoNotas({
  id,
  etiqueta,
  ayuda,
  valor,
  alCambiar,
  maximo,
}: {
  id: string;
  etiqueta: string;
  ayuda?: string;
  valor: string;
  alCambiar: (valor: string) => void;
  maximo: number;
}) {
  const [soportado, setSoportado] = useState(false);
  const [escuchando, setEscuchando] = useState(false);
  const reconocimiento = useRef<ReconocimientoVoz | null>(null);
  const valorActual = useRef(valor);
  valorActual.current = valor;

  useEffect(() => {
    setSoportado(obtenerReconocimiento() !== null);
    return () => reconocimiento.current?.stop();
  }, []);

  const alternar = () => {
    if (escuchando) {
      reconocimiento.current?.stop();
      return;
    }
    const Constructor = obtenerReconocimiento();
    if (!Constructor) return;

    const r = new Constructor();
    r.lang = 'es-CO';
    r.continuous = true;
    r.interimResults = false;
    r.onresult = (evento) => {
      let dictado = '';
      for (let i = evento.resultIndex; i < evento.results.length; i += 1) {
        const resultado = evento.results[i];
        if (resultado?.isFinal) dictado += resultado[0].transcript;
      }
      dictado = dictado.trim();
      if (!dictado) return;
      const previo = valorActual.current.trim();
      const frase = dictado.charAt(0).toUpperCase() + dictado.slice(1);
      alCambiar((previo ? `${previo}. ${frase}` : frase).slice(0, maximo));
    };
    r.onend = () => setEscuchando(false);
    r.onerror = () => setEscuchando(false);
    reconocimiento.current = r;
    r.start();
    setEscuchando(true);
  };

  return (
    <Campo id={id} etiqueta={etiqueta} ayuda={ayuda}>
      {soportado ? (
        <button
          type="button"
          className="boton boton--secundario"
          aria-pressed={escuchando}
          onClick={alternar}
        >
          <IconoMicrofono />
          {escuchando ? 'Escuchando… toque para terminar' : 'Dictar nota'}
        </button>
      ) : null}
      <label className="solo-lectores" htmlFor={`${id}-texto`}>
        {etiqueta}
      </label>
      <textarea
        id={`${id}-texto`}
        className="entrada"
        value={valor}
        maxLength={maximo}
        onChange={(e) => alCambiar(e.target.value)}
        placeholder={soportado ? 'También puede escribir aquí' : 'Escriba aquí (opcional)'}
      />
    </Campo>
  );
}

// ─── Acompañante de la visita ───────────────────────────────────────────

const ID_ACOMPANANTE = 'acompanante';

/** Recuerda el acompañante para ofrecerlo en los siguientes registros del día. */
export function recordarAcompanante(nombre: string | undefined): void {
  if (nombre?.trim()) recordarValor(ID_ACOMPANANTE, nombre.trim(), []);
}

/**
 * RF-R · «Quién acompaña la visita». Opcional. Los nombres usados antes se
 * ofrecen como botones para tocar con guantes, y el campo de texto queda para
 * escribir uno nuevo.
 */
export function CampoAcompanante({
  valor,
  alCambiar,
}: {
  valor: string;
  alCambiar: (valor: string) => void;
}) {
  const [recientes, setRecientes] = useState<string[]>([]);
  useEffect(() => setRecientes(leerRecientes(ID_ACOMPANANTE).slice(0, 3)), []);
  const id = ID_ACOMPANANTE;

  return (
    <Campo id={id} etiqueta="¿Quién lo acompaña?" ayuda="Opcional. Déjelo vacío si fue solo.">
      {recientes.length > 0 ? (
        <div className="opciones" role="group" aria-label="Acompañantes recientes">
          {recientes.map((nombre) => (
            <button
              key={nombre}
              type="button"
              className="opcion"
              aria-pressed={valor === nombre}
              onClick={() => alCambiar(valor === nombre ? '' : nombre)}
            >
              <span className="opcion__marca">
                <IconoCheck tamano={TAMANO_ICONO.m} />
              </span>
              {nombre}
            </button>
          ))}
        </div>
      ) : null}
      <label className="etiqueta" htmlFor={`${id}-texto`}>
        Nombre
      </label>
      <input
        id={`${id}-texto`}
        className="entrada"
        value={valor}
        maxLength={120}
        autoComplete="name"
        autoCapitalize="words"
        placeholder="Ej.: Julián Pérez"
        onChange={(e) => alCambiar(e.target.value)}
      />
    </Campo>
  );
}
