'use client';

import { type ReactNode, useEffect, useState } from 'react';
import type { EstadoLocal } from '@/lib/bd-local';
import { ETIQUETA_ESTADO_LOCAL } from '@/lib/formato';
import {
  IconoCargando,
  IconoCheck,
  IconoInfo,
  IconoPunto,
  IconoTriangulo,
  TAMANO_ICONO,
} from './iconos';

/** `true` después de `ms` milisegundos: evita destellos en cargas breves. */
export function useRetraso(ms: number): boolean {
  const [cumplido, setCumplido] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setCumplido(true), ms);
    return () => window.clearTimeout(t);
  }, [ms]);
  return cumplido;
}

/**
 * Estado de envío de un registro (guía, sección 5): cada estado tiene forma
 * propia —punto, giro, marca, triángulo— además de color, porque al sol la
 * discriminación cromática se degrada. Al cambiar de estado, el indicador se
 * vuelve a montar (clave = estado) y su entrada animada muestra que el trabajo
 * salió del dispositivo; la animación corre una vez por cambio.
 */
export function IndicadorEstado({ estado }: { estado: EstadoLocal }) {
  const clase =
    estado === 'SINCRONIZADO'
      ? 'estado estado--sincronizado'
      : estado === 'REQUIERE_REVISION'
        ? 'estado estado--revision'
        : 'estado estado--pendiente';

  const icono =
    estado === 'SINCRONIZADO' ? (
      <IconoCheck tamano={TAMANO_ICONO.s} />
    ) : estado === 'REQUIERE_REVISION' ? (
      <IconoTriangulo tamano={TAMANO_ICONO.s} />
    ) : estado === 'ENVIANDO' ? (
      <IconoCargando tamano={TAMANO_ICONO.s} />
    ) : (
      <IconoPunto tamano={TAMANO_ICONO.s} />
    );

  return (
    <span key={estado} className={`${clase} estado--cambia`}>
      {icono}
      {ETIQUETA_ESTADO_LOCAL[estado]}
    </span>
  );
}

type TipoAviso = 'info' | 'exito' | 'advertencia' | 'error';

export function Aviso({
  tipo = 'info',
  titulo,
  children,
  rol,
}: {
  tipo?: TipoAviso;
  titulo?: string;
  children?: ReactNode;
  /** `alert` para errores que el usuario debe atender de inmediato. */
  rol?: 'alert' | 'status';
}) {
  const icono =
    tipo === 'exito' ? <IconoCheck /> : tipo === 'info' ? <IconoInfo /> : <IconoTriangulo />;
  return (
    <div className={`aviso aviso--${tipo}`} role={rol}>
      {icono}
      <div className="pila pila--compacta">
        {titulo ? <strong>{titulo}</strong> : null}
        {children}
      </div>
    </div>
  );
}

/**
 * Indicador para una acción puntual (enviar, descargar). Las cargas de
 * pantalla usan esqueletos (`esqueleto.tsx`). Aparece solo si la espera pasa
 * de 300 ms: una carga breve no debe parpadear.
 */
export function PantallaCarga({ texto = 'Cargando…' }: { texto?: string }) {
  const visible = useRetraso(300);
  if (!visible) return null;
  return (
    <div className="cargando" role="status">
      <IconoCargando />
      {texto}
    </div>
  );
}

/**
 * Estado vacío: ícono, explicación y la acción sugerida (especificación §5),
 * p. ej. «Aún no hay inspecciones en esta colmena · Registrar la primera».
 */
export function EstadoVacio({
  icono,
  titulo,
  children,
  accion,
}: {
  icono: ReactNode;
  titulo: string;
  children?: ReactNode;
  accion?: ReactNode;
}) {
  return (
    <div className="estado-vacio">
      <span className="estado-vacio__icono">{icono}</span>
      <p className="estado-vacio__titulo">{titulo}</p>
      {children}
      {accion}
    </div>
  );
}

/**
 * Error: la causa en lenguaje claro y cómo reintentar. Nunca muestra códigos
 * técnicos; los mensajes ya llegan traducidos desde `lib/api.ts`.
 */
export function EstadoError({
  titulo,
  causa,
  alReintentar,
  reintentando = false,
}: {
  titulo: string;
  causa: string;
  alReintentar?: () => void;
  reintentando?: boolean;
}) {
  return (
    <div className="estado-vacio estado-vacio--error" role="alert">
      <span className="estado-vacio__icono">
        <IconoTriangulo tamano={TAMANO_ICONO.l} />
      </span>
      <p className="estado-vacio__titulo">{titulo}</p>
      <p>{causa}</p>
      {alReintentar ? (
        <button
          type="button"
          className="boton boton--secundario"
          onClick={alReintentar}
          disabled={reintentando}
        >
          {reintentando ? 'Reintentando…' : 'Reintentar'}
        </button>
      ) : null}
    </div>
  );
}
