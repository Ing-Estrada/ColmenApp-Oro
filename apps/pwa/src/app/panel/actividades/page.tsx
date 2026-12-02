'use client';

import {
  ESTADOS_TAREA,
  ETIQUETAS,
  type CatalogoCampo,
  type EstadoTarea,
  type TareaVista,
} from '@colmenapp/shared';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Aviso, PantallaCarga } from '@/componentes/estado';
import { ErrorApi, apiJson, consulta } from '@/lib/api';
import { diasDesde, formatearDia, hoyIso } from '@/lib/formato';

const SUGERENCIAS = [
  'Revisión general',
  'Alimentar',
  'Tratamiento contra varroa',
  'Cambio de reina',
  'Llevar cera estampada',
  'Agregar alza',
  'Cosechar',
];

function enDias(dias: number): string {
  const d = new Date(`${hoyIso()}T12:00:00`);
  d.setDate(d.getDate() + dias);
  return d.toISOString().slice(0, 10);
}

/**
 * Programación de actividades (RF-10). Lo programado aquí aparece en el
 * dispositivo del registrador, también sin conexión, en el apiario o la
 * colmena correspondiente (RF-13).
 */
export default function PaginaActividades() {
  const [catalogo, setCatalogo] = useState<CatalogoCampo | null>(null);
  const [tareas, setTareas] = useState<TareaVista[] | null>(null);
  const [estado, setEstado] = useState<EstadoTarea | ''>('PENDIENTE');
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);

  const [apiarioId, setApiarioId] = useState('');
  const [colmenaId, setColmenaId] = useState('');
  const [fechaObjetivo, setFechaObjetivo] = useState(enDias(7));
  const [descripcion, setDescripcion] = useState('');
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async (e: EstadoTarea | '') => {
    try {
      setTareas(await apiJson<TareaVista[]>(`/tareas${consulta({ estado: e })}`));
    } catch (err) {
      setError(err instanceof ErrorApi ? err.message : 'No se pudo cargar las actividades.');
    }
  }, []);

  useEffect(() => {
    document.title = 'Actividades · ColmenApp Oro';
    apiJson<CatalogoCampo>('/catalogo')
      .then(setCatalogo)
      .catch((e: unknown) => setError(e instanceof ErrorApi ? e.message : 'No se pudo cargar.'));
  }, []);

  useEffect(() => {
    void cargar(estado);
  }, [estado, cargar]);

  const programar = async (evento: FormEvent) => {
    evento.preventDefault();
    setError(null);
    setExito(null);
    if (!apiarioId && !colmenaId) {
      setError('Elija el apiario o la colmena donde se hará la actividad.');
      return;
    }
    if (descripcion.trim().length < 3) {
      setError('Describa la actividad (al menos 3 caracteres).');
      return;
    }
    setGuardando(true);
    try {
      await apiJson<TareaVista>('/tareas', {
        method: 'POST',
        body: JSON.stringify({
          descripcion: descripcion.trim(),
          fechaObjetivo,
          ...(apiarioId ? { apiarioId } : {}),
          ...(colmenaId ? { colmenaId } : {}),
        }),
      });
      setDescripcion('');
      setColmenaId('');
      setExito('Actividad programada. El registrador la verá en su dispositivo al sincronizar.');
      await cargar(estado);
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No se pudo programar la actividad.');
    } finally {
      setGuardando(false);
    }
  };

  const cambiarEstado = async (id: string, nuevo: EstadoTarea) => {
    setError(null);
    try {
      await apiJson<TareaVista>(`/tareas/${id}/estado`, {
        method: 'PATCH',
        body: JSON.stringify({ estado: nuevo }),
      });
      await cargar(estado);
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No se pudo actualizar la actividad.');
    }
  };

  const colmenas = (catalogo?.colmenas ?? []).filter(
    (c) => !apiarioId || c.apiarioId === apiarioId,
  );

  return (
    <main id="contenido" className="contenido">
      <h2>Programar actividad</h2>
      <form className="tarjeta pila" onSubmit={(e) => void programar(e)}>
        <div className="filtros">
          <div className="etiqueta">
            <label htmlFor="tarea-apiario">Apiario</label>
            <select
              id="tarea-apiario"
              className="entrada"
              value={apiarioId}
              onChange={(e) => {
                setApiarioId(e.target.value);
                setColmenaId('');
              }}
            >
              <option value="">Elija…</option>
              {catalogo?.apiarios.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nombre}
                </option>
              ))}
            </select>
          </div>
          <div className="etiqueta">
            <label htmlFor="tarea-colmena">Colmena (opcional)</label>
            <select
              id="tarea-colmena" className="entrada" value={colmenaId} onChange={(e) => setColmenaId(e.target.value)}>
              <option value="">Todo el apiario</option>
              {colmenas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.codigo}
                </option>
              ))}
            </select>
          </div>
          <div className="etiqueta">
            <label htmlFor="tarea-fecha-objetivo">Fecha objetivo</label>
            <input
              id="tarea-fecha-objetivo"
              type="date"
              className="entrada"
              value={fechaObjetivo}
              min={hoyIso()}
              onChange={(e) => setFechaObjetivo(e.target.value)}
              required
            />
          </div>
        </div>
        <div className="etiqueta">
          <label htmlFor="tarea-descripcion">Descripción</label>
          <textarea
            id="tarea-descripcion"
            className="entrada"
            value={descripcion}
            maxLength={500}
            onChange={(e) => setDescripcion(e.target.value)}
            style={{ minHeight: 80 }}
          />
        </div>
        <div className="atajos" role="group" aria-label="Descripciones frecuentes">
          {SUGERENCIAS.map((s) => (
            <button key={s} type="button" className="boton" onClick={() => setDescripcion(s)}>
              {s}
            </button>
          ))}
        </div>
        <div>
          <button type="submit" className="boton boton--primario" disabled={guardando}>
            {guardando ? 'Programando…' : 'Programar actividad'}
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
          <Aviso tipo="exito">
            <p>{exito}</p>
          </Aviso>
        </div>
      ) : null}

      <div className="fila" style={{ justifyContent: 'space-between' }}>
        <h2>Actividades</h2>
        <label className="fila">
          Mostrar
          <select
            className="entrada"
            style={{ width: 'auto' }}
            value={estado}
            onChange={(e) => setEstado(e.target.value as EstadoTarea | '')}
          >
            {ESTADOS_TAREA.map((e) => (
              <option key={e} value={e}>
                {ETIQUETAS.estadoTarea[e]}
              </option>
            ))}
            <option value="">Todas</option>
          </select>
        </label>
      </div>

      {!tareas ? (
        <PantallaCarga />
      ) : tareas.length === 0 ? (
        <p className="texto-suave">No hay actividades en este estado.</p>
      ) : (
        <div className="tabla-contenedor">
          <table className="tabla">
            <caption className="solo-lectores">Actividades programadas</caption>
            <thead>
              <tr>
                <th scope="col">Fecha objetivo</th>
                <th scope="col">Lugar</th>
                <th scope="col">Actividad</th>
                <th scope="col">Programó</th>
                <th scope="col">Estado</th>
              </tr>
            </thead>
            <tbody>
              {tareas.map((t) => {
                const vencida = t.estado === 'PENDIENTE' && diasDesde(t.fechaObjetivo) > 0;
                return (
                  <tr key={t.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {formatearDia(t.fechaObjetivo)}
                      {vencida ? (
                        <div className="estado estado--revision">Vencida</div>
                      ) : null}
                    </td>
                    <td>
                      {t.apiarioNombre}
                      {t.colmenaCodigo ? ` · ${t.colmenaCodigo}` : ' · Todo el apiario'}
                    </td>
                    <td>{t.descripcion}</td>
                    <td>{t.creadaPor}</td>
                    <td>
                      <label className="solo-lectores" htmlFor={`estado-${t.id}`}>
                        Estado de «{t.descripcion}»
                      </label>
                      <select
                        id={`estado-${t.id}`}
                        className="entrada"
                        value={t.estado}
                        onChange={(e) => void cambiarEstado(t.id, e.target.value as EstadoTarea)}
                      >
                        {ESTADOS_TAREA.map((e) => (
                          <option key={e} value={e}>
                            {ETIQUETAS.estadoTarea[e]}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
