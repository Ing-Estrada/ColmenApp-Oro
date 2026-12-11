'use client';

import {
  type ApiarioAdminVista,
  type ColmenaAdminVista,
  ESTADOS_COLMENA,
  ETIQUETAS,
  type EstadoColmena,
  type ResultadoImportacionVista,
} from '@colmenapp/shared';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Aviso, PantallaCarga } from '@/componentes/estado';
import {
  CampoPanel,
  EntradaTexto,
  numeroOpcional,
  textoOpcional,
} from '@/componentes/formulario-panel';
import { IconoDescarga } from '@/componentes/iconos';
import { ErrorApi, apiJson, consulta, descargarArchivo, erroresPorCampo } from '@/lib/api';
import { formatearDia, formatearFechaHora } from '@/lib/formato';

type Mensaje = { tipo: 'exito' | 'error'; texto: string } | null;

function MensajeResultado({ mensaje }: { mensaje: Mensaje }) {
  if (!mensaje) return null;
  return mensaje.tipo === 'error' ? (
    <Aviso tipo="error" rol="alert">
      <p>{mensaje.texto}</p>
    </Aviso>
  ) : (
    <div role="status">
      <Aviso tipo="exito">
        <p>{mensaje.texto}</p>
      </Aviso>
    </div>
  );
}

// ─── Carga inicial desde Excel ───────────────────────────────────────────────

function leerBase64(archivo: File): Promise<string> {
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader();
    lector.onload = () => resolver(String(lector.result).replace(/^data:[^,]*,/, ''));
    lector.onerror = () => rechazar(new Error('No se pudo leer el archivo.'));
    lector.readAsDataURL(archivo);
  });
}

function Importacion({ alTerminar }: { alTerminar: () => void }) {
  const [archivo, setArchivo] = useState<File | null>(null);
  const [vista, setVista] = useState<ResultadoImportacionVista | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState<Mensaje>(null);

  const enviar = async (confirmar: boolean) => {
    if (!archivo) return;
    setOcupado(true);
    setMensaje(null);
    try {
      const resultado = await apiJson<ResultadoImportacionVista>('/colmenas/importar', {
        method: 'POST',
        body: JSON.stringify({
          nombreArchivo: archivo.name,
          contenidoBase64: await leerBase64(archivo),
          confirmar,
        }),
      });
      setVista(resultado);
      if (resultado.confirmado) {
        setMensaje({
          tipo: 'exito',
          texto:
            `Se importaron ${String(resultado.colmenasCreadas)} colmenas` +
            (resultado.apiariosNuevos.length
              ? ` y se crearon los apiarios ${resultado.apiariosNuevos.join(', ')}`
              : '') +
            '. Los registradores las verán al actualizar el catálogo.',
        });
        alTerminar();
      }
    } catch (e) {
      setMensaje({
        tipo: 'error',
        texto: e instanceof ErrorApi ? e.message : 'No se pudo procesar el archivo.',
      });
    } finally {
      setOcupado(false);
    }
  };

  return (
    <section className="tarjeta pila" aria-labelledby="titulo-importacion">
      <h2 id="titulo-importacion">Carga inicial desde Excel</h2>
      <p className="texto-suave">
        Suba el Excel con las colmenas de cada apiario. Primero verá una revisión fila por fila; no
        se crea nada hasta que confirme, y si alguna fila tiene un error no se importa ninguna.
      </p>
      <div className="fila fila--al-pie">
        <button
          type="button"
          className="boton"
          onClick={() =>
            void descargarArchivo('/colmenas/plantilla', 'colmenapp-plantilla-colmenas.xlsx').catch(
              (e: unknown) =>
                setMensaje({
                  tipo: 'error',
                  texto: e instanceof ErrorApi ? e.message : 'No se pudo descargar la plantilla.',
                }),
            )
          }
        >
          <IconoDescarga />
          Descargar plantilla
        </button>
        <CampoPanel id="archivo-colmenas" etiqueta="Archivo de Excel (.xlsx)">
          <input
            id="archivo-colmenas"
            type="file"
            className="entrada"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={(e) => {
              setArchivo(e.target.files?.[0] ?? null);
              setVista(null);
              setMensaje(null);
            }}
          />
        </CampoPanel>
        <button
          type="button"
          className="boton boton--secundario"
          disabled={!archivo || ocupado}
          onClick={() => void enviar(false)}
        >
          {ocupado && !vista ? 'Revisando…' : 'Revisar archivo'}
        </button>
      </div>

      <MensajeResultado mensaje={mensaje} />

      {vista && !vista.confirmado ? (
        <div className="pila">
          <p aria-live="polite">
            Hoja «{vista.hoja}»: <strong>{vista.validas} filas listas</strong>
            {vista.conErrores ? (
              <>
                {' '}
                y <strong className="texto-error">{vista.conErrores} con errores</strong>
              </>
            ) : null}
            .
            {vista.apiariosNuevos.length
              ? ` Se crearán los apiarios: ${vista.apiariosNuevos.join(', ')}.`
              : ''}
          </p>
          <div className="tabla-contenedor tabla-contenedor--limitada">
            <table className="tabla">
              <caption className="solo-lectores">Revisión del archivo, fila por fila</caption>
              <thead>
                <tr>
                  <th scope="col">Fila</th>
                  <th scope="col">Apiario</th>
                  <th scope="col">Código</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Instalada</th>
                  <th scope="col">Origen</th>
                  <th scope="col">Resultado</th>
                </tr>
              </thead>
              <tbody>
                {vista.filas.map((f) => (
                  <tr key={f.fila}>
                    <td>{f.fila}</td>
                    <td className="sin-salto">{f.apiario}</td>
                    <td className="texto-fuerte sin-salto">{f.codigo}</td>
                    <td>{f.estado ? ETIQUETAS.estadoColmena[f.estado] : '—'}</td>
                    <td>{f.instaladaEn ? formatearDia(f.instaladaEn) : ''}</td>
                    <td>{f.origen ?? ''}</td>
                    <td>
                      {f.errores.length === 0 ? (
                        <span className="estado estado--sincronizado">Lista</span>
                      ) : (
                        <ul className="lista-sin-estilo texto-error">
                          {f.errores.map((e) => (
                            <li key={e}>{e}</li>
                          ))}
                        </ul>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {vista.conErrores === 0 ? (
            <div>
              <button
                type="button"
                className="boton boton--primario"
                disabled={ocupado}
                onClick={() => void enviar(true)}
              >
                {ocupado ? 'Importando…' : `Importar ${String(vista.validas)} colmenas`}
              </button>
            </div>
          ) : (
            <Aviso tipo="advertencia">
              <p>Corrija las filas marcadas en el Excel y vuelva a cargarlo.</p>
            </Aviso>
          )}
        </div>
      ) : null}
    </section>
  );
}

// ─── Apiarios ────────────────────────────────────────────────────────────────

interface BorradorApiario {
  nombre: string;
  vereda: string;
  municipio: string;
  departamento: string;
  latitud: string;
  longitud: string;
  altitudMetros: string;
  notas: string;
}

const apiarioVacio: BorradorApiario = {
  nombre: '',
  vereda: '',
  municipio: 'La Argentina',
  departamento: 'Huila',
  latitud: '',
  longitud: '',
  altitudMetros: '',
  notas: '',
};

function borradorDeApiario(a: ApiarioAdminVista): BorradorApiario {
  return {
    nombre: a.nombre,
    vereda: a.vereda ?? '',
    municipio: a.municipio,
    departamento: a.departamento,
    latitud: a.latitud?.toString() ?? '',
    longitud: a.longitud?.toString() ?? '',
    altitudMetros: a.altitudMetros?.toString() ?? '',
    notas: a.notas ?? '',
  };
}

function FormularioApiario({
  existente,
  alGuardar,
  alCancelar,
}: {
  existente: ApiarioAdminVista | null;
  alGuardar: (texto: string) => void;
  alCancelar: () => void;
}) {
  const [b, setB] = useState<BorradorApiario>(
    existente ? borradorDeApiario(existente) : apiarioVacio,
  );
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const campo = (c: keyof BorradorApiario) => (v: string) => setB((p) => ({ ...p, [c]: v }));

  const guardar = async (evento: FormEvent) => {
    evento.preventDefault();
    setError(null);
    const numeros = {
      latitud: numeroOpcional(b.latitud),
      longitud: numeroOpcional(b.longitud),
      altitudMetros: numeroOpcional(b.altitudMetros),
    };
    const invalidos = Object.entries(numeros).filter(([, v]) => Number.isNaN(v));
    if (invalidos.length) {
      setErrores(Object.fromEntries(invalidos.map(([c]) => [c, 'Escriba un número.'])));
      return;
    }
    setGuardando(true);
    try {
      await apiJson(existente ? `/apiarios/${existente.id}` : '/apiarios', {
        method: existente ? 'PATCH' : 'POST',
        body: JSON.stringify({
          nombre: b.nombre.trim(),
          vereda: textoOpcional(b.vereda),
          municipio: b.municipio.trim(),
          departamento: b.departamento.trim(),
          ...numeros,
          notas: textoOpcional(b.notas),
        }),
      });
      alGuardar(
        existente
          ? `Apiario «${b.nombre.trim()}» actualizado.`
          : `Apiario «${b.nombre.trim()}» creado.`,
      );
    } catch (e) {
      setErrores(erroresPorCampo(e));
      setError(e instanceof ErrorApi ? e.message : 'No se pudo guardar el apiario.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form className="tarjeta pila" onSubmit={(e) => void guardar(e)} noValidate>
      <h3>{existente ? `Editar ${existente.nombre}` : 'Nuevo apiario'}</h3>
      <div className="formulario-rejilla">
        <EntradaTexto
          id="apiario-nombre"
          etiqueta="Nombre"
          valor={b.nombre}
          alCambiar={campo('nombre')}
          error={errores['nombre']}
          requerido
          maximo={120}
        />
        <EntradaTexto
          id="apiario-vereda"
          etiqueta="Vereda"
          valor={b.vereda}
          alCambiar={campo('vereda')}
          error={errores['vereda']}
          maximo={120}
        />
        <EntradaTexto
          id="apiario-municipio"
          etiqueta="Municipio"
          valor={b.municipio}
          alCambiar={campo('municipio')}
          error={errores['municipio']}
          requerido
          maximo={120}
        />
        <EntradaTexto
          id="apiario-departamento"
          etiqueta="Departamento"
          valor={b.departamento}
          alCambiar={campo('departamento')}
          error={errores['departamento']}
          requerido
          maximo={120}
        />
        <EntradaTexto
          id="apiario-latitud"
          etiqueta="Latitud"
          tipo="number"
          valor={b.latitud}
          alCambiar={campo('latitud')}
          error={errores['latitud']}
          ayuda="Grados decimales, p. ej. 2.2041"
        />
        <EntradaTexto
          id="apiario-longitud"
          etiqueta="Longitud"
          tipo="number"
          valor={b.longitud}
          alCambiar={campo('longitud')}
          error={errores['longitud']}
          ayuda="Grados decimales, p. ej. -75.9731"
        />
        <EntradaTexto
          id="apiario-altitud"
          etiqueta="Altitud (m)"
          tipo="number"
          valor={b.altitudMetros}
          alCambiar={campo('altitudMetros')}
          error={errores['altitudMetros']}
        />
      </div>
      <CampoPanel id="apiario-notas" etiqueta="Notas" error={errores['notas']}>
        <textarea
          id="apiario-notas"
          className="entrada"
          value={b.notas}
          maxLength={2_000}
          onChange={(e) => setB((p) => ({ ...p, notas: e.target.value }))}
        />
      </CampoPanel>
      {error ? (
        <Aviso tipo="error" rol="alert">
          <p>{error}</p>
        </Aviso>
      ) : null}
      <div className="fila">
        <button type="submit" className="boton boton--primario" disabled={guardando}>
          {guardando ? 'Guardando…' : existente ? 'Guardar cambios' : 'Crear apiario'}
        </button>
        <button type="button" className="boton" onClick={alCancelar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

// ─── Colmenas ────────────────────────────────────────────────────────────────

interface BorradorColmena {
  codigo: string;
  apiarioId: string;
  estado: EstadoColmena;
  instaladaEn: string;
  origen: string;
  notas: string;
}

function FormularioColmena({
  existente,
  apiarios,
  apiarioInicial,
  alGuardar,
  alCancelar,
}: {
  existente: ColmenaAdminVista | null;
  apiarios: ApiarioAdminVista[];
  apiarioInicial: string;
  alGuardar: (texto: string) => void;
  alCancelar: () => void;
}) {
  const [b, setB] = useState<BorradorColmena>(
    existente
      ? {
          codigo: existente.codigo,
          apiarioId: existente.apiarioId,
          estado: existente.estado,
          instaladaEn: existente.instaladaEn ?? '',
          origen: existente.origen ?? '',
          notas: existente.notas ?? '',
        }
      : {
          codigo: '',
          apiarioId: apiarioInicial,
          estado: 'ACTIVA',
          instaladaEn: '',
          origen: '',
          notas: '',
        },
  );
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const campo = (c: keyof BorradorColmena) => (v: string) => setB((p) => ({ ...p, [c]: v }));
  const activos = apiarios.filter((a) => a.activo || a.id === b.apiarioId);

  const guardar = async (evento: FormEvent) => {
    evento.preventDefault();
    setError(null);
    setGuardando(true);
    try {
      await apiJson(existente ? `/colmenas/${existente.id}` : '/colmenas', {
        method: existente ? 'PATCH' : 'POST',
        body: JSON.stringify({
          codigo: b.codigo.trim(),
          apiarioId: b.apiarioId,
          estado: b.estado,
          instaladaEn: b.instaladaEn || null,
          origen: textoOpcional(b.origen),
          notas: textoOpcional(b.notas),
        }),
      });
      const codigo = b.codigo.trim().toUpperCase();
      alGuardar(existente ? `Colmena ${codigo} actualizada.` : `Colmena ${codigo} creada.`);
    } catch (e) {
      setErrores(erroresPorCampo(e));
      setError(e instanceof ErrorApi ? e.message : 'No se pudo guardar la colmena.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form className="tarjeta pila" onSubmit={(e) => void guardar(e)} noValidate>
      <h3>{existente ? `Editar colmena ${existente.codigo}` : 'Nueva colmena'}</h3>
      {existente && existente.registros > 0 ? (
        <p className="texto-suave">
          Tiene {existente.registros} registros. Su historial se conserva aunque cambie de apiario o
          de estado.
        </p>
      ) : null}
      <div className="formulario-rejilla">
        <EntradaTexto
          id="colmena-codigo"
          etiqueta="Código rotulado"
          valor={b.codigo}
          alCambiar={campo('codigo')}
          error={errores['codigo']}
          requerido
          maximo={30}
          ayuda="Se guarda en mayúsculas, p. ej. BO-01"
        />
        <CampoPanel id="colmena-apiario" etiqueta="Apiario *" error={errores['apiarioId']}>
          <select
            id="colmena-apiario"
            className="entrada"
            value={b.apiarioId}
            onChange={(e) => campo('apiarioId')(e.target.value)}
            required
          >
            <option value="">Elija…</option>
            {activos.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nombre}
              </option>
            ))}
          </select>
        </CampoPanel>
        <CampoPanel id="colmena-estado" etiqueta="Estado" error={errores['estado']}>
          <select
            id="colmena-estado"
            className="entrada"
            value={b.estado}
            onChange={(e) => setB((p) => ({ ...p, estado: e.target.value as EstadoColmena }))}
          >
            {ESTADOS_COLMENA.map((e) => (
              <option key={e} value={e}>
                {ETIQUETAS.estadoColmena[e]}
              </option>
            ))}
          </select>
        </CampoPanel>
        <EntradaTexto
          id="colmena-instalada"
          etiqueta="Fecha de instalación"
          tipo="date"
          valor={b.instaladaEn}
          alCambiar={campo('instaladaEn')}
          error={errores['instaladaEn']}
        />
        <EntradaTexto
          id="colmena-origen"
          etiqueta="Origen"
          valor={b.origen}
          alCambiar={campo('origen')}
          error={errores['origen']}
          maximo={120}
          ayuda="Enjambre, división, núcleo comprado…"
        />
      </div>
      <CampoPanel id="colmena-notas" etiqueta="Notas" error={errores['notas']}>
        <textarea
          id="colmena-notas"
          className="entrada"
          value={b.notas}
          maxLength={2_000}
          onChange={(e) => setB((p) => ({ ...p, notas: e.target.value }))}
        />
      </CampoPanel>
      {error ? (
        <Aviso tipo="error" rol="alert">
          <p>{error}</p>
        </Aviso>
      ) : null}
      <div className="fila">
        <button type="submit" className="boton boton--primario" disabled={guardando}>
          {guardando ? 'Guardando…' : existente ? 'Guardar cambios' : 'Crear colmena'}
        </button>
        <button type="button" className="boton" onClick={alCancelar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

/**
 * RF-14 · Administración de apiarios y colmenas, con la carga inicial desde
 * Excel. Nada se borra: un apiario se desactiva y una colmena pasa a
 * «Perdida» o «Trasladada»; su historial sigue consultable.
 */
export default function PaginaEstructura() {
  const [apiarios, setApiarios] = useState<ApiarioAdminVista[] | null>(null);
  const [colmenas, setColmenas] = useState<ColmenaAdminVista[] | null>(null);
  const [filtroApiario, setFiltroApiario] = useState('');
  const [editandoApiario, setEditandoApiario] = useState<ApiarioAdminVista | 'nuevo' | null>(null);
  const [editandoColmena, setEditandoColmena] = useState<ColmenaAdminVista | 'nueva' | null>(null);
  const [mensaje, setMensaje] = useState<Mensaje>(null);

  const cargar = useCallback(async () => {
    try {
      const [a, c] = await Promise.all([
        apiJson<ApiarioAdminVista[]>('/apiarios'),
        apiJson<ColmenaAdminVista[]>(`/colmenas${consulta({ apiarioId: filtroApiario })}`),
      ]);
      setApiarios(a);
      setColmenas(c);
    } catch (e) {
      setMensaje({
        tipo: 'error',
        texto: e instanceof ErrorApi ? e.message : 'No se pudo cargar.',
      });
    }
  }, [filtroApiario]);

  useEffect(() => {
    document.title = 'Apiarios y colmenas · ColmenApp Oro';
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const terminar = (texto: string) => {
    setEditandoApiario(null);
    setEditandoColmena(null);
    setMensaje({ tipo: 'exito', texto });
    void cargar();
  };

  const cambiarActivo = async (a: ApiarioAdminVista) => {
    setMensaje(null);
    try {
      await apiJson(`/apiarios/${a.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ activo: !a.activo }),
      });
      terminar(
        a.activo
          ? `«${a.nombre}» desactivado: sale del catálogo de campo en la próxima actualización.`
          : `«${a.nombre}» activado de nuevo.`,
      );
    } catch (e) {
      setMensaje({
        tipo: 'error',
        texto: e instanceof ErrorApi ? e.message : 'No se pudo cambiar.',
      });
    }
  };

  const cambiarEstadoColmena = async (c: ColmenaAdminVista, estado: EstadoColmena) => {
    setMensaje(null);
    try {
      await apiJson(`/colmenas/${c.id}`, { method: 'PATCH', body: JSON.stringify({ estado }) });
      terminar(`Colmena ${c.codigo}: ${ETIQUETAS.estadoColmena[estado]}.`);
    } catch (e) {
      setMensaje({
        tipo: 'error',
        texto: e instanceof ErrorApi ? e.message : 'No se pudo cambiar.',
      });
    }
  };

  if (!apiarios || !colmenas) {
    return (
      <main id="contenido" className="contenido">
        <MensajeResultado mensaje={mensaje} />
        <PantallaCarga />
      </main>
    );
  }

  return (
    <main id="contenido" className="contenido">
      <h2>Apiarios y colmenas</h2>
      <MensajeResultado mensaje={mensaje} />

      <Importacion alTerminar={() => void cargar()} />

      <section className="pila" aria-labelledby="titulo-apiarios">
        <div className="fila fila--extremos">
          <h2 id="titulo-apiarios">Apiarios</h2>
          <button type="button" className="boton" onClick={() => setEditandoApiario('nuevo')}>
            Nuevo apiario
          </button>
        </div>
        {editandoApiario ? (
          <FormularioApiario
            key={editandoApiario === 'nuevo' ? 'nuevo' : editandoApiario.id}
            existente={editandoApiario === 'nuevo' ? null : editandoApiario}
            alGuardar={terminar}
            alCancelar={() => setEditandoApiario(null)}
          />
        ) : null}
        <div className="tabla-contenedor">
          <table className="tabla">
            <caption className="solo-lectores">Apiarios de la asociación</caption>
            <thead>
              <tr>
                <th scope="col">Nombre</th>
                <th scope="col">Ubicación</th>
                <th scope="col">Colmenas en uso</th>
                <th scope="col">Estado</th>
                <th scope="col">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {apiarios.map((a) => (
                <tr key={a.id}>
                  <td className="texto-fuerte">{a.nombre}</td>
                  <td>
                    {[a.vereda ? `Vereda ${a.vereda}` : null, a.municipio, a.departamento]
                      .filter(Boolean)
                      .join(', ')}
                  </td>
                  <td>
                    {a.colmenasEnUso}
                    {a.colmenasTotal > a.colmenasEnUso
                      ? ` (de ${String(a.colmenasTotal)} en total)`
                      : ''}
                  </td>
                  <td>{a.activo ? 'Activo' : 'Desactivado'}</td>
                  <td>
                    <div className="fila fila--compacta">
                      <button type="button" className="boton" onClick={() => setEditandoApiario(a)}>
                        Editar<span className="solo-lectores"> {a.nombre}</span>
                      </button>
                      <button type="button" className="boton" onClick={() => void cambiarActivo(a)}>
                        {a.activo ? 'Desactivar' : 'Activar'}
                        <span className="solo-lectores"> {a.nombre}</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="pila" aria-labelledby="titulo-colmenas">
        <div className="fila fila--extremos">
          <h2 id="titulo-colmenas">Colmenas</h2>
          <div className="fila fila--al-pie">
            <CampoPanel id="filtro-colmenas-apiario" etiqueta="Apiario">
              <select
                id="filtro-colmenas-apiario"
                className="entrada"
                value={filtroApiario}
                onChange={(e) => setFiltroApiario(e.target.value)}
              >
                <option value="">Todos</option>
                {apiarios.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nombre}
                  </option>
                ))}
              </select>
            </CampoPanel>
            <button type="button" className="boton" onClick={() => setEditandoColmena('nueva')}>
              Nueva colmena
            </button>
          </div>
        </div>
        {editandoColmena ? (
          <FormularioColmena
            key={editandoColmena === 'nueva' ? 'nueva' : editandoColmena.id}
            existente={editandoColmena === 'nueva' ? null : editandoColmena}
            apiarios={apiarios}
            apiarioInicial={filtroApiario}
            alGuardar={terminar}
            alCancelar={() => setEditandoColmena(null)}
          />
        ) : null}
        {colmenas.length === 0 ? (
          <p className="texto-suave">No hay colmenas. Cárguelas desde Excel o créelas una a una.</p>
        ) : (
          <div className="tabla-contenedor">
            <table className="tabla">
              <caption className="solo-lectores">Colmenas</caption>
              <thead>
                <tr>
                  <th scope="col">Código</th>
                  <th scope="col">Apiario</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Instalada</th>
                  <th scope="col">Origen</th>
                  <th scope="col">Registros</th>
                  <th scope="col">Último registro</th>
                  <th scope="col">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {colmenas.map((c) => (
                  <tr key={c.id}>
                    <td className="texto-fuerte sin-salto">{c.codigo}</td>
                    <td>{c.apiarioNombre}</td>
                    <td>
                      <label className="solo-lectores" htmlFor={`estado-colmena-${c.id}`}>
                        Estado de la colmena {c.codigo}
                      </label>
                      <select
                        id={`estado-colmena-${c.id}`}
                        className="entrada"
                        value={c.estado}
                        onChange={(e) =>
                          void cambiarEstadoColmena(c, e.target.value as EstadoColmena)
                        }
                      >
                        {ESTADOS_COLMENA.map((e) => (
                          <option key={e} value={e}>
                            {ETIQUETAS.estadoColmena[e]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>{c.instaladaEn ? formatearDia(c.instaladaEn) : ''}</td>
                    <td>{c.origen ?? ''}</td>
                    <td>{c.registros}</td>
                    <td className="sin-salto">
                      {c.ultimoRegistro ? formatearFechaHora(c.ultimoRegistro) : 'Sin registros'}
                    </td>
                    <td>
                      <button type="button" className="boton" onClick={() => setEditandoColmena(c)}>
                        Editar<span className="solo-lectores"> colmena {c.codigo}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
