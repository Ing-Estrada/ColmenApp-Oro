import { ETIQUETAS, type EstadoTarea } from '@colmenapp/shared';
import type { TareaLocal } from '@/lib/bd-local';
import { diasDesde, formatearDia } from '@/lib/formato';
import { IconoPortapapeles } from './iconos';

function vencimiento(fecha: string): { texto: string; clase: string } {
  const dias = diasDesde(fecha);
  if (dias > 0) {
    return {
      texto: dias === 1 ? 'Vencida ayer' : `Vencida hace ${String(dias)} días`,
      clase: 'estado estado--revision',
    };
  }
  if (dias === 0) return { texto: 'Para hoy', clase: 'estado estado--pendiente' };
  return {
    texto: dias === -1 ? 'Para mañana' : `En ${String(-dias)} días`,
    clase: 'estado estado--sincronizado',
  };
}

/** Actividades programadas por el administrador: «qué tocaba hacerle» (RF-13). */
export function ListaTareas({
  tareas,
  mostrarLugar = true,
}: {
  tareas: TareaLocal[];
  mostrarLugar?: boolean;
}) {
  if (tareas.length === 0) {
    return <p className="texto-suave">No hay actividades pendientes.</p>;
  }

  return (
    <ul className="lista-sin-estilo">
      {tareas.map((t) => {
        const v = vencimiento(t.fechaObjetivo);
        return (
          <li key={t.id} className="tarjeta pila" style={{ gap: 6 }}>
            <div className="fila" style={{ justifyContent: 'space-between' }}>
              <span className={v.clase}>
                <IconoPortapapeles tamano={20} />
                {v.texto}
              </span>
              <span className="texto-suave">{formatearDia(t.fechaObjetivo)}</span>
            </div>
            <p style={{ fontWeight: 600 }}>{t.descripcion}</p>
            {mostrarLugar ? (
              <p className="texto-suave">
                {t.colmenaCodigo ? `Colmena ${t.colmenaCodigo} · ` : 'Todo el apiario · '}
                {t.apiarioNombre ?? ''}
                {t.estado !== 'PENDIENTE'
                  ? ` · ${ETIQUETAS.estadoTarea[t.estado as EstadoTarea]}`
                  : ''}
              </p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
