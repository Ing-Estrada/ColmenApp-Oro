'use client';

import {
  ETIQUETAS,
  type CatalogoCampo,
  type Pagina,
  type RegistroVista,
  TIPOS_REGISTRO,
  type TipoRegistro,
  describirCambio,
} from '@colmenapp/shared';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Aviso, PantallaCarga } from '@/componentes/estado';
import { IconoDescarga, IconoLupa } from '@/componentes/iconos';
import { ErrorApi, apiFetch, apiJson, consulta } from '@/lib/api';
import { detallesDeVista, formatearDia, formatearFechaHora } from '@/lib/formato';
import {
  type ClaveRango,
  RANGOS,
  RANGOS_VACIOS,
  type Rangos,
  parametrosRango,
  rangosActivos,
  validarRangos,
} from '@/lib/filtros-panel';
import { type Periodo, aInstantes, bimestre, ultimosMeses } from '@/lib/periodos';

interface Filtro extends Rangos {
  apiarioId: string;
  colmenaId: string;
  tipo: TipoRegistro | '';
  desde: string;
  hasta: string;
}

const POR_PAGINA = 50;

function parametros(f: Filtro) {
  return {
    apiarioId: f.apiarioId,
    colmenaId: f.colmenaId,
    tipo: f.tipo,
    ...aInstantes({ desde: f.desde, hasta: f.hasta }),
    ...parametrosRango(f),
  };
}

/**
 * Registros y reportes del administrador.
 *
 * RF-04 (filtrar), RF-05 (periodos bimestrales) y RF-08 (Excel). El archivo
 * XLSX es el criterio de aceptación del cliente (CA-01, CA-02): sale con una
 * hoja por tipo de registro y el mismo filtro que se ve en pantalla.
 */
export default function PaginaRegistros() {
  const [catalogo, setCatalogo] = useState<CatalogoCampo | null>(null);
  const [filtro, setFiltro] = useState<Filtro>({
    apiarioId: '',
    colmenaId: '',
    tipo: '',
    ...RANGOS_VACIOS,
    ...bimestre(0),
  });
  const [erroresRango, setErroresRango] = useState<Partial<Record<ClaveRango, string>>>({});
  const [aplicado, setAplicado] = useState<Filtro>(filtro);
  const [pagina, setPagina] = useState(1);
  const [resultado, setResultado] = useState<Pagina<RegistroVista> | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [descargando, setDescargando] = useState(false);

  useEffect(() => {
    document.title = 'Registros y reportes · ColmenApp Oro';
    apiJson<CatalogoCampo>('/catalogo')
      .then(setCatalogo)
      .catch((e: unknown) => setError(e instanceof ErrorApi ? e.message : 'No se pudo cargar.'));
  }, []);

  const buscar = useCallback(async (f: Filtro, p: number) => {
    setCargando(true);
    setError(null);
    try {
      setResultado(
        await apiJson<Pagina<RegistroVista>>(
          `/registros${consulta({ ...parametros(f), pagina: p, porPagina: POR_PAGINA })}`,
        ),
      );
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No se pudo consultar los registros.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void buscar(aplicado, pagina);
  }, [aplicado, pagina, buscar]);

  const aplicar = (evento?: FormEvent) => {
    evento?.preventDefault();
    const errores = validarRangos(filtro);
    setErroresRango(errores);
    if (Object.keys(errores).length > 0) {
      document.getElementById(`rango-${Object.keys(errores)[0] ?? ''}-min`)?.focus();
      return;
    }
    setPagina(1);
    setAplicado({ ...filtro });
  };

  const usarPeriodo = (p: Periodo | null) => {
    const nuevo = { ...filtro, desde: p?.desde ?? '', hasta: p?.hasta ?? '' };
    setFiltro(nuevo);
    setPagina(1);
    setAplicado(nuevo);
  };

  const descargar = async () => {
    setDescargando(true);
    setError(null);
    try {
      const respuesta = await apiFetch(`/registros/exportar${consulta(parametros(aplicado))}`);
      const nombre =
        /filename="([^"]+)"/.exec(respuesta.headers.get('content-disposition') ?? '')?.[1] ??
        'colmenapp-registros.xlsx';
      const url = URL.createObjectURL(await respuesta.blob());
      const enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = nombre;
      document.body.append(enlace);
      enlace.click();
      enlace.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No se pudo generar el archivo de Excel.');
    } finally {
      setDescargando(false);
    }
  };

  const colmenas = (catalogo?.colmenas ?? []).filter(
    (c) => !filtro.apiarioId || c.apiarioId === filtro.apiarioId,
  );
  const totalPaginas = resultado ? Math.max(1, Math.ceil(resultado.total / POR_PAGINA)) : 1;

  return (
    <main id="contenido" className="contenido">
      <div className="fila fila--extremos">
        <h2>Registros de campo</h2>
        <button
          type="button"
          className="boton boton--primario"
          onClick={() => void descargar()}
          disabled={descargando || !resultado || resultado.total === 0}
        >
          <IconoDescarga />
          {descargando ? 'Generando Excel…' : 'Descargar Excel (XLSX)'}
        </button>
      </div>

      <form className="tarjeta pila" onSubmit={aplicar} aria-label="Filtros">
        <div className="atajos" role="group" aria-label="Periodo rápido">
          <button type="button" className="boton" onClick={() => usarPeriodo(bimestre(0))}>
            Bimestre actual
          </button>
          <button type="button" className="boton" onClick={() => usarPeriodo(bimestre(-1))}>
            Bimestre anterior
          </button>
          <button type="button" className="boton" onClick={() => usarPeriodo(ultimosMeses(12))}>
            Últimos 12 meses
          </button>
          <button type="button" className="boton" onClick={() => usarPeriodo(null)}>
            Todo
          </button>
        </div>
        <div className="filtros">
          <div className="etiqueta">
            <label htmlFor="filtro-apiario">Apiario</label>
            <select
              id="filtro-apiario"
              className="entrada"
              value={filtro.apiarioId}
              onChange={(e) => setFiltro({ ...filtro, apiarioId: e.target.value, colmenaId: '' })}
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
            <label htmlFor="filtro-colmena">Colmena</label>
            <select
              id="filtro-colmena"
              className="entrada"
              value={filtro.colmenaId}
              onChange={(e) => setFiltro({ ...filtro, colmenaId: e.target.value })}
            >
              <option value="">Todas</option>
              {colmenas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.codigo}
                </option>
              ))}
            </select>
          </div>
          <div className="etiqueta">
            <label htmlFor="filtro-tipo-de-registro">Tipo de registro</label>
            <select
              id="filtro-tipo-de-registro"
              className="entrada"
              value={filtro.tipo}
              onChange={(e) => setFiltro({ ...filtro, tipo: e.target.value as TipoRegistro | '' })}
            >
              <option value="">Todos</option>
              {TIPOS_REGISTRO.map((t) => (
                <option key={t} value={t}>
                  {ETIQUETAS.tipoRegistro[t]}
                </option>
              ))}
            </select>
          </div>
          <div className="etiqueta">
            <label htmlFor="filtro-desde">Desde</label>
            <input
              id="filtro-desde"
              type="date"
              className="entrada"
              value={filtro.desde}
              onChange={(e) => setFiltro({ ...filtro, desde: e.target.value })}
            />
          </div>
          <div className="etiqueta">
            <label htmlFor="filtro-hasta">Hasta</label>
            <input
              id="filtro-hasta"
              type="date"
              className="entrada"
              value={filtro.hasta}
              onChange={(e) => setFiltro({ ...filtro, hasta: e.target.value })}
            />
          </div>
          <button type="submit" className="boton boton--primario">
            <IconoLupa />
            Buscar
          </button>
        </div>
        <details className="filtros-rango" open={rangosActivos(filtro) > 0 || undefined}>
          <summary>
            Filtrar por cantidades
            {rangosActivos(filtro) > 0 ? ` (${String(rangosActivos(filtro))} activos)` : ''}
          </summary>
          <p className="texto-suave">
            Cada rango deja solo los registros de su tipo y usa los valores ya corregidos.
          </p>
          <div className="filtros">
            {RANGOS.map((r) => {
              const error = erroresRango[r.clave];
              const idError = `rango-${r.clave}-error`;
              return (
                <fieldset
                  key={r.clave}
                  className="rango"
                  aria-describedby={error ? idError : undefined}
                >
                  <legend>
                    {r.etiqueta} ({r.unidad})
                  </legend>
                  <div className="fila">
                    {(['Min', 'Max'] as const).map((extremo) => {
                      const clave = `${r.clave}${extremo}` as const;
                      return (
                        <div key={extremo} className="etiqueta">
                          <label htmlFor={`rango-${r.clave}-${extremo.toLowerCase()}`}>
                            {extremo === 'Min' ? 'Desde' : 'Hasta'}
                          </label>
                          <input
                            id={`rango-${r.clave}-${extremo.toLowerCase()}`}
                            className="entrada"
                            inputMode="decimal"
                            autoComplete="off"
                            value={filtro[clave]}
                            aria-invalid={error ? true : undefined}
                            onChange={(e) => {
                              setFiltro({ ...filtro, [clave]: e.target.value });
                              setErroresRango((p) => ({ ...p, [r.clave]: undefined }));
                            }}
                          />
                        </div>
                      );
                    })}
                  </div>
                  {error ? (
                    <p id={idError} className="campo__error" role="alert">
                      {error}
                    </p>
                  ) : null}
                </fieldset>
              );
            })}
          </div>
          {rangosActivos(filtro) > 0 ? (
            <button
              type="button"
              className="boton"
              onClick={() => {
                const nuevo = { ...filtro, ...RANGOS_VACIOS };
                setFiltro(nuevo);
                setErroresRango({});
                setPagina(1);
                setAplicado(nuevo);
              }}
            >
              Quitar los rangos
            </button>
          ) : null}
        </details>
      </form>

      {error ? (
        <Aviso tipo="error" rol="alert">
          <p>{error}</p>
        </Aviso>
      ) : null}

      {!resultado && cargando ? <PantallaCarga texto="Consultando registros…" /> : null}

      {resultado ? (
        <>
          <p role="status" className="texto-suave">
            {resultado.total === 0
              ? 'No hay registros con este filtro.'
              : `${String(resultado.total)} registros${
                  aplicado.desde || aplicado.hasta
                    ? ` entre ${aplicado.desde ? formatearDia(aplicado.desde) : 'el inicio'} y ${
                        aplicado.hasta ? formatearDia(aplicado.hasta) : 'hoy'
                      }`
                    : ''
                }.`}
            {cargando ? ' Actualizando…' : ''}
          </p>

          {resultado.total > 0 ? (
            <div className="tabla-contenedor">
              <table className="tabla">
                <caption className="solo-lectores">Registros de campo filtrados</caption>
                <thead>
                  <tr>
                    <th scope="col">Fecha</th>
                    <th scope="col">Apiario</th>
                    <th scope="col">Colmena</th>
                    <th scope="col">Tipo</th>
                    <th scope="col">Detalle</th>
                    <th scope="col">Registró</th>
                    <th scope="col">Observaciones</th>
                  </tr>
                </thead>
                <tbody>
                  {resultado.elementos.map((r) => (
                    <tr key={r.id}>
                      <td className="sin-salto">{formatearFechaHora(r.fechaEvento)}</td>
                      <td>{r.apiarioNombre}</td>
                      <td className="texto-fuerte sin-salto">{r.colmenaCodigo}</td>
                      <td>{ETIQUETAS.tipoRegistro[r.tipo]}</td>
                      <td>{detallesDeVista(r).join(' · ')}</td>
                      <td>{r.registradoPor}</td>
                      <td>
                        <div className="pila pila--compacta">
                          {r.correcciones.length > 0 ? (
                            // El valor mostrado ya es el corregido; aquí se ve qué cambió,
                            // quién, cuándo y por qué (RF-07).
                            <details className="correcciones">
                              <summary className="insignia">
                                Corregido
                                {r.correcciones.length > 1
                                  ? ` (${String(r.correcciones.length)})`
                                  : ''}
                              </summary>
                              <ul className="lista-sin-estilo">
                                {r.correcciones.map((c) => (
                                  <li key={c.id} className="correcciones__elemento">
                                    {c.cambios.map((cambio) => (
                                      <span key={cambio.campo} className="correcciones__cambio">
                                        {describirCambio(cambio)}
                                      </span>
                                    ))}
                                    <span className="texto-suave">
                                      {c.motivo} — {c.autor}, {formatearFechaHora(c.creadoEn)}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </details>
                          ) : null}
                          {r.ubicacionVerosimil === false ? (
                            <span className="insignia texto-advertencia">Ubicación dudosa</span>
                          ) : null}
                          {r.notas ? <span className="texto-suave">{r.notas}</span> : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {totalPaginas > 1 ? (
            <nav className="paginacion" aria-label="Páginas de resultados">
              <button
                type="button"
                className="boton"
                disabled={pagina <= 1}
                onClick={() => setPagina((p) => p - 1)}
              >
                Anterior
              </button>
              <span>
                Página {pagina} de {totalPaginas}
              </span>
              <button
                type="button"
                className="boton"
                disabled={pagina >= totalPaginas}
                onClick={() => setPagina((p) => p + 1)}
              >
                Siguiente
              </button>
            </nav>
          ) : null}
        </>
      ) : null}
    </main>
  );
}
