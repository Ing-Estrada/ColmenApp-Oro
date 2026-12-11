'use client';

import type { CatalogoCampo, ReporteNecesidadesVista } from '@colmenapp/shared';
import { useCallback, useEffect, useState } from 'react';
import { EstadoError, EstadoVacio, PantallaCarga } from '@/componentes/estado';
import { IconoCheck, TAMANO_ICONO } from '@/componentes/iconos';
import { ErrorApi, apiJson, consulta } from '@/lib/api';
import { formatearFecha, formatearFechaHora } from '@/lib/formato';

/**
 * RF-N · Qué necesita cada apiario para la próxima visita.
 *
 * Objetivo 1 del formulario de requerimientos: «se sabrá qué necesita con
 * respecto a materiales, cera, núcleos, vitaminas, replicación y otras
 * labores». Sale del último diagnóstico de cada colmena activa: lo que el
 * registrador marcó como faltante y la alimentación cuando las reservas de
 * miel quedaron escasas o nulas.
 */
export default function PaginaNecesidades() {
  const [catalogo, setCatalogo] = useState<CatalogoCampo | null>(null);
  const [apiarioId, setApiarioId] = useState('');
  const [reporte, setReporte] = useState<ReporteNecesidadesVista | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Necesidades por apiario · ColmenApp Oro';
    apiJson<CatalogoCampo>('/catalogo')
      .then(setCatalogo)
      .catch(() => setCatalogo(null));
  }, []);

  const cargar = useCallback(async (id: string, vigente: () => boolean = () => true) => {
    setCargando(true);
    setError(null);
    try {
      const r = await apiJson<ReporteNecesidadesVista>(
        `/reportes/necesidades${consulta({ apiarioId: id })}`,
      );
      if (vigente()) setReporte(r);
    } catch (e) {
      if (vigente())
        setError(e instanceof ErrorApi ? e.message : 'No se pudo calcular el reporte.');
    } finally {
      if (vigente()) setCargando(false);
    }
  }, []);

  useEffect(() => {
    let vigente = true;
    void cargar(apiarioId, () => vigente);
    return () => {
      vigente = false;
    };
  }, [apiarioId, cargar]);

  const apiarios = reporte?.apiarios ?? [];

  return (
    <main id="contenido" className="contenido">
      <div className="pila pila--compacta">
        <h2>Necesidades por apiario</h2>
        <p className="texto-suave">
          Lo que hay que llevar en la próxima visita, según el último diagnóstico de cada colmena
          activa: los faltantes marcados en campo y la alimentación cuando las reservas de miel
          quedaron escasas o nulas.
        </p>
      </div>

      <section className="tarjeta pila" aria-label="Filtros">
        <div className="filtros">
          <div className="etiqueta">
            <label htmlFor="necesidades-apiario">Apiario</label>
            <select
              id="necesidades-apiario"
              className="entrada"
              value={apiarioId}
              onChange={(e) => setApiarioId(e.target.value)}
            >
              <option value="">Todos</option>
              {catalogo?.apiarios.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nombre}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {error ? (
        <EstadoError
          titulo="No se pudo calcular el reporte"
          causa={error}
          alReintentar={() => void cargar(apiarioId)}
          reintentando={cargando}
        />
      ) : !reporte ? (
        <PantallaCarga texto="Calculando necesidades…" />
      ) : apiarios.length === 0 ? (
        <EstadoVacio
          icono={<IconoCheck tamano={TAMANO_ICONO.xl} />}
          titulo="No hay colmenas activas con este filtro"
        />
      ) : (
        <>
          <p className="texto-suave" role="status">
            Calculado el {formatearFechaHora(reporte.generadoEn)}.{cargando ? ' Actualizando…' : ''}
          </p>
          {apiarios.map((a) => {
            const sinDiagnostico = a.colmenasActivas - a.colmenasConDiagnostico;
            const idTitulo = `necesidades-${a.apiarioId}`;
            return (
              <section key={a.apiarioId} className="tarjeta pila" aria-labelledby={idTitulo}>
                <div className="fila fila--extremos">
                  <h3 id={idTitulo}>{a.apiarioNombre}</h3>
                  <span className="texto-suave">
                    {a.colmenasConDiagnostico} de {a.colmenasActivas} colmenas con diagnóstico
                    {a.diagnosticoMasAntiguo
                      ? ` · el más antiguo del ${formatearFecha(a.diagnosticoMasAntiguo)}`
                      : ''}
                  </span>
                </div>
                {a.necesidades.length === 0 ? (
                  <p>
                    {a.colmenasConDiagnostico === 0
                      ? 'Aún no hay diagnósticos: no se sabe qué necesita.'
                      : 'Nada pendiente en el último diagnóstico de sus colmenas.'}
                  </p>
                ) : (
                  <div className="tabla-contenedor">
                    <table className="tabla">
                      <caption className="solo-lectores">Necesidades de {a.apiarioNombre}</caption>
                      <thead>
                        <tr>
                          <th scope="col">Necesidad</th>
                          <th scope="col">Colmenas</th>
                          <th scope="col">Cuáles</th>
                        </tr>
                      </thead>
                      <tbody>
                        {a.necesidades.map((n) => (
                          <tr key={`${n.origen}:${n.necesidad}`}>
                            <th scope="row">{n.necesidad}</th>
                            <td>{n.colmenas.length}</td>
                            <td>{n.colmenas.join(', ')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {sinDiagnostico > 0 && a.colmenasConDiagnostico > 0 ? (
                  <p className="texto-suave">
                    {sinDiagnostico === 1
                      ? '1 colmena no tiene diagnóstico y no entra en la cuenta.'
                      : `${String(sinDiagnostico)} colmenas no tienen diagnóstico y no entran en la cuenta.`}
                  </p>
                ) : null}
              </section>
            );
          })}
        </>
      )}
    </main>
  );
}
