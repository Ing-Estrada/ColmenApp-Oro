'use client';

import {
  type CatalogoCampo,
  ETIQUETAS,
  PRODUCTOS_COSECHA,
  type ProductoCosecha,
  type ReporteProductividadVista,
} from '@colmenapp/shared';
import { type CSSProperties, useEffect, useState } from 'react';
import { Aviso, PantallaCarga } from '@/componentes/estado';
import { ErrorApi, apiJson, consulta } from '@/lib/api';
import { formatearDia, formatearFecha, formatearNumero } from '@/lib/formato';
import { type Periodo, aInstantes, bimestre, ultimosMeses } from '@/lib/periodos';

const ATAJOS: { nombre: string; periodo: () => Partial<Periodo> }[] = [
  { nombre: 'Último año', periodo: () => ultimosMeses(12) },
  { nombre: 'Últimos 6 meses', periodo: () => ultimosMeses(6) },
  { nombre: 'Bimestre actual', periodo: () => bimestre(0) },
  { nombre: 'Bimestre anterior', periodo: () => bimestre(-1) },
  { nombre: 'Todo el historial', periodo: () => ({}) },
];

/**
 * RF-12 · Colmenas más productoras por producto.
 *
 * Insumo para elegir castas de cría de abejas reina. Junto a los kilos se
 * muestra el temperamento y la cámara de cría del último diagnóstico: una
 * colmena muy productiva pero altamente defensiva no es buena madre de reinas.
 */
export default function PaginaProductividad() {
  const [catalogo, setCatalogo] = useState<CatalogoCampo | null>(null);
  const [producto, setProducto] = useState<ProductoCosecha>('MIEL');
  const [apiarioId, setApiarioId] = useState('');
  const [periodo, setPeriodo] = useState<Partial<Periodo>>(() => ultimosMeses(12));
  const [atajo, setAtajo] = useState('Último año');
  const [soloNobles, setSoloNobles] = useState(false);
  const [reporte, setReporte] = useState<ReporteProductividadVista | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Colmenas más productoras · ColmenApp Oro';
    apiJson<CatalogoCampo>('/catalogo')
      .then(setCatalogo)
      .catch(() => setCatalogo(null));
  }, []);

  useEffect(() => {
    let vigente = true;
    setCargando(true);
    setError(null);
    apiJson<ReporteProductividadVista>(
      `/reportes/productividad${consulta({ producto, apiarioId, limite: 200, ...aInstantes(periodo) })}`,
    )
      .then((r) => {
        if (vigente) setReporte(r);
      })
      .catch((e: unknown) => {
        if (vigente)
          setError(e instanceof ErrorApi ? e.message : 'No se pudo calcular el reporte.');
      })
      .finally(() => {
        if (vigente) setCargando(false);
      });
    return () => {
      vigente = false;
    };
  }, [producto, apiarioId, periodo]);

  const filas = (reporte?.colmenas ?? []).filter((c) => !soloNobles || c.temperamento === 'NOBLE');
  const maximo = Math.max(...filas.map((c) => c.totalKg), 0);

  return (
    <main id="contenido" className="contenido">
      <div className="pila pila--compacta">
        <h2>Colmenas más productoras</h2>
        <p className="texto-suave">
          Kilos cosechados por colmena, con las correcciones aplicadas. Sirve para elegir las
          colmenas madre de la cría de reinas: conviene preferir las productivas y de temperamento
          noble.
        </p>
      </div>

      <section className="tarjeta pila" aria-label="Filtros">
        <div className="filtros">
          <div className="etiqueta">
            <label htmlFor="prod-producto">Producto</label>
            <select
              id="prod-producto"
              className="entrada"
              value={producto}
              onChange={(e) => setProducto(e.target.value as ProductoCosecha)}
            >
              {PRODUCTOS_COSECHA.map((p) => (
                <option key={p} value={p}>
                  {ETIQUETAS.productoCosecha[p]}
                </option>
              ))}
            </select>
          </div>
          <div className="etiqueta">
            <label htmlFor="prod-apiario">Apiario</label>
            <select
              id="prod-apiario"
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
          <div className="etiqueta">
            <label htmlFor="prod-desde">Desde</label>
            <input
              id="prod-desde"
              type="date"
              className="entrada"
              value={periodo.desde ?? ''}
              onChange={(e) => {
                setAtajo('');
                setPeriodo(
                  (p) => ({ ...p, desde: e.target.value || undefined }) as Partial<Periodo>,
                );
              }}
            />
          </div>
          <div className="etiqueta">
            <label htmlFor="prod-hasta">Hasta</label>
            <input
              id="prod-hasta"
              type="date"
              className="entrada"
              value={periodo.hasta ?? ''}
              onChange={(e) => {
                setAtajo('');
                setPeriodo(
                  (p) => ({ ...p, hasta: e.target.value || undefined }) as Partial<Periodo>,
                );
              }}
            />
          </div>
        </div>
        <div className="atajos" role="group" aria-label="Periodos frecuentes">
          {ATAJOS.map((a) => (
            <button
              key={a.nombre}
              type="button"
              className="boton"
              aria-pressed={atajo === a.nombre}
              onClick={() => {
                setAtajo(a.nombre);
                setPeriodo(a.periodo());
              }}
            >
              {a.nombre}
            </button>
          ))}
        </div>
        <label className="casilla">
          <input
            type="checkbox"
            checked={soloNobles}
            onChange={(e) => setSoloNobles(e.target.checked)}
          />
          Solo colmenas de temperamento noble (último diagnóstico)
        </label>
      </section>

      {error ? (
        <Aviso tipo="error" rol="alert">
          <p>{error}</p>
        </Aviso>
      ) : null}

      {cargando && !reporte ? (
        <PantallaCarga texto="Calculando…" />
      ) : reporte ? (
        <>
          <div className="resumen-cifras" aria-live="polite">
            <div className="cifra">
              <div className="cifra__valor">{formatearNumero(reporte.totalKg)} kg</div>
              <div className="cifra__etiqueta">
                {ETIQUETAS.productoCosecha[reporte.producto]} en el periodo
              </div>
            </div>
            <div className="cifra">
              <div className="cifra__valor">{reporte.colmenasConCosecha}</div>
              <div className="cifra__etiqueta">Colmenas con cosecha</div>
            </div>
            <div className="cifra">
              <div className="cifra__valor">
                {reporte.colmenasConCosecha
                  ? `${formatearNumero(Math.round((reporte.totalKg / reporte.colmenasConCosecha) * 100) / 100)} kg`
                  : '—'}
              </div>
              <div className="cifra__etiqueta">Promedio por colmena</div>
            </div>
          </div>

          {filas.length === 0 ? (
            <p className="texto-suave">
              {soloNobles && reporte.colmenas.length > 0
                ? 'Ninguna colmena con cosecha tiene temperamento noble en su último diagnóstico.'
                : `No hay cosechas de ${ETIQUETAS.productoCosecha[reporte.producto].toLowerCase()} en este periodo.`}
            </p>
          ) : (
            <div className="tabla-contenedor">
              <table className="tabla">
                <caption className="solo-lectores">
                  Colmenas ordenadas por kilos de {ETIQUETAS.productoCosecha[reporte.producto]}
                  {reporte.desde ? ` desde ${formatearDia(reporte.desde.slice(0, 10))}` : ''}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Puesto</th>
                    <th scope="col">Colmena</th>
                    <th scope="col">Total</th>
                    <th scope="col">Cosechas</th>
                    <th scope="col">Kg por cosecha</th>
                    <th scope="col">Última cosecha</th>
                    <th scope="col">Temperamento</th>
                    <th scope="col">Cámara de cría</th>
                  </tr>
                </thead>
                <tbody>
                  {filas.map((c) => (
                    <tr key={c.colmenaId}>
                      <td>{c.posicion}</td>
                      <td className="sin-salto">
                        <strong>{c.codigo}</strong>
                        <div className="texto-suave">
                          {c.apiarioNombre}
                          {c.estado !== 'ACTIVA' ? ` · ${ETIQUETAS.estadoColmena[c.estado]}` : ''}
                        </div>
                      </td>
                      <td>
                        <div className="barra-dato">
                          <span
                            className="barra-dato__barra"
                            aria-hidden="true"
                            style={
                              {
                                '--proporcion': String(maximo ? c.totalKg / maximo : 0),
                              } as CSSProperties
                            }
                          />
                          <strong className="sin-salto">{formatearNumero(c.totalKg)} kg</strong>
                        </div>
                      </td>
                      <td>{c.cosechas}</td>
                      <td>{formatearNumero(c.promedioKg)} kg</td>
                      <td className="sin-salto">{formatearFecha(c.ultimaCosecha)}</td>
                      <td>
                        {c.temperamento
                          ? ETIQUETAS.temperamento[c.temperamento]
                          : 'Sin diagnóstico'}
                      </td>
                      <td>
                        {c.estadoCamaraCria ? ETIQUETAS.estadoCamaraCria[c.estadoCamaraCria] : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : null}
    </main>
  );
}
