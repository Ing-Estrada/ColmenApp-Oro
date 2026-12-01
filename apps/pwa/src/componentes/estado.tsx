import type { ReactNode } from 'react';
import type { EstadoLocal } from '@/lib/bd-local';
import { ETIQUETA_ESTADO_LOCAL } from '@/lib/formato';
import {
  IconoCargando,
  IconoCheck,
  IconoInfo,
  IconoPunto,
  IconoTriangulo,
} from './iconos';

/**
 * Estado de sincronización de un registro (guía, sección 5): cada estado
 * tiene forma propia —punto, marca, triángulo— además de color, porque al sol
 * la discriminación cromática se degrada.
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
      <IconoCheck tamano={20} />
    ) : estado === 'REQUIERE_REVISION' ? (
      <IconoTriangulo tamano={20} />
    ) : estado === 'ENVIANDO' ? (
      <IconoCargando tamano={20} />
    ) : (
      <IconoPunto tamano={20} />
    );

  return (
    <span className={clase}>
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
    tipo === 'exito' ? (
      <IconoCheck />
    ) : tipo === 'info' ? (
      <IconoInfo />
    ) : (
      <IconoTriangulo />
    );
  return (
    <div className={`aviso aviso--${tipo}`} role={rol}>
      {icono}
      <div className="pila" style={{ gap: 4 }}>
        {titulo ? <strong>{titulo}</strong> : null}
        {children}
      </div>
    </div>
  );
}

export function PantallaCarga({ texto = 'Cargando…' }: { texto?: string }) {
  return (
    <div className="cargando" role="status">
      <IconoCargando />
      {texto}
    </div>
  );
}
