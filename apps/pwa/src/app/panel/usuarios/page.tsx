'use client';

import {
  type ContrasenaTemporalVista,
  ETIQUETAS,
  ROLES,
  type Rol,
  type UsuarioAdminVista,
} from '@colmenapp/shared';
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Aviso, PantallaCarga } from '@/componentes/estado';
import { CampoPanel, EntradaTexto, textoOpcional } from '@/componentes/formulario-panel';
import { ErrorApi, apiFetch, apiJson, erroresPorCampo } from '@/lib/api';
import { formatearFechaHora } from '@/lib/formato';
import { useSesion } from '@/lib/sesion';

type Mensaje = { tipo: 'exito' | 'error'; texto: string } | null;

/** Contraseña inicial legible para dictar: sin 0/O ni 1/l/I. */
function contrasenaAlAzar(): string {
  const alfabeto = 'abcdefghijkmnpqrstuvwxyz23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const letras = Array.from(bytes, (b) => alfabeto[b % alfabeto.length] ?? 'a').join('');
  return letras.match(/.{4}/g)?.join('-') ?? letras;
}

interface Borrador {
  usuario: string;
  nombreCompleto: string;
  rol: Rol;
  telefono: string;
  contrasena: string;
}

function FormularioUsuario({
  existente,
  esUnoMismo,
  alGuardar,
  alCancelar,
}: {
  existente: UsuarioAdminVista | null;
  esUnoMismo: boolean;
  alGuardar: (texto: string, contrasena?: ContrasenaTemporalVista) => void;
  alCancelar: () => void;
}) {
  const [b, setB] = useState<Borrador>(
    existente
      ? {
          usuario: existente.usuario,
          nombreCompleto: existente.nombreCompleto,
          rol: existente.rol,
          telefono: existente.telefono ?? '',
          contrasena: '',
        }
      : { usuario: '', nombreCompleto: '', rol: 'REGISTRADOR', telefono: '', contrasena: '' },
  );
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const campo = (c: keyof Borrador) => (v: string) => setB((p) => ({ ...p, [c]: v }));

  const guardar = async (evento: FormEvent) => {
    evento.preventDefault();
    setError(null);
    setErrores({});
    setGuardando(true);
    try {
      if (existente) {
        await apiJson(`/usuarios/${existente.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            nombreCompleto: b.nombreCompleto.trim(),
            telefono: textoOpcional(b.telefono),
            ...(esUnoMismo ? {} : { rol: b.rol }),
          }),
        });
        alGuardar(`Datos de ${b.nombreCompleto.trim()} actualizados.`);
      } else {
        const telefono = textoOpcional(b.telefono);
        await apiJson('/usuarios', {
          method: 'POST',
          body: JSON.stringify({
            usuario: b.usuario.trim().toLowerCase(),
            nombreCompleto: b.nombreCompleto.trim(),
            rol: b.rol,
            contrasena: b.contrasena,
            ...(telefono ? { telefono } : {}),
          }),
        });
        alGuardar(`Usuario «${b.usuario.trim().toLowerCase()}» creado.`, {
          usuario: b.usuario.trim().toLowerCase(),
          contrasenaTemporal: b.contrasena,
        });
      }
    } catch (e) {
      setErrores(erroresPorCampo(e));
      setError(e instanceof ErrorApi ? e.message : 'No se pudo guardar el usuario.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form className="tarjeta pila" onSubmit={(e) => void guardar(e)} noValidate>
      <h3>{existente ? `Editar a ${existente.nombreCompleto}` : 'Nuevo usuario'}</h3>
      <div className="formulario-rejilla">
        {existente ? null : (
          <EntradaTexto
            id="usuario-usuario"
            etiqueta="Usuario para ingresar"
            valor={b.usuario}
            alCambiar={campo('usuario')}
            error={errores['usuario']}
            requerido
            maximo={40}
            ayuda="Minúsculas, números, punto o guion. P. ej. maria.perez"
          />
        )}
        <EntradaTexto
          id="usuario-nombre"
          etiqueta="Nombre completo"
          valor={b.nombreCompleto}
          alCambiar={campo('nombreCompleto')}
          error={errores['nombreCompleto']}
          requerido
          maximo={120}
        />
        <CampoPanel id="usuario-rol" etiqueta="Rol *" error={errores['rol']}>
          <select
            id="usuario-rol"
            className="entrada"
            value={b.rol}
            disabled={esUnoMismo}
            onChange={(e) => setB((p) => ({ ...p, rol: e.target.value as Rol }))}
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ETIQUETAS.rol[r]}
              </option>
            ))}
          </select>
        </CampoPanel>
        <EntradaTexto
          id="usuario-telefono"
          etiqueta="Teléfono"
          tipo="tel"
          valor={b.telefono}
          alCambiar={campo('telefono')}
          error={errores['telefono']}
          maximo={15}
          ayuda="Opcional. Solo dígitos."
        />
      </div>
      {existente ? null : (
        <div className="fila fila--al-pie">
          <div className="crece">
            <EntradaTexto
              id="usuario-contrasena"
              etiqueta="Contraseña inicial"
              valor={b.contrasena}
              alCambiar={campo('contrasena')}
              error={errores['contrasena']}
              requerido
              maximo={128}
              autocompletar="new-password"
              ayuda="Al menos 12 caracteres. Dígasela a la persona y pídale cambiarla en «Mi cuenta»."
            />
          </div>
          <button
            type="button"
            className="boton"
            onClick={() => campo('contrasena')(contrasenaAlAzar())}
          >
            Generar una al azar
          </button>
        </div>
      )}
      {error ? (
        <Aviso tipo="error" rol="alert">
          <p>{error}</p>
        </Aviso>
      ) : null}
      <div className="fila">
        <button type="submit" className="boton boton--primario" disabled={guardando}>
          {guardando ? 'Guardando…' : existente ? 'Guardar cambios' : 'Crear usuario'}
        </button>
        <button type="button" className="boton" onClick={alCancelar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

/** La contraseña temporal se muestra una sola vez: el servidor solo guarda su hash. */
function ContrasenaEntregada({
  datos,
  alCerrar,
}: {
  datos: ContrasenaTemporalVista;
  alCerrar: () => void;
}) {
  const titulo = useRef<HTMLHeadingElement>(null);
  const [copiada, setCopiada] = useState(false);
  useEffect(() => titulo.current?.focus(), []);
  return (
    <section className="tarjeta pila" aria-labelledby="titulo-contrasena" role="status">
      <h3 id="titulo-contrasena" ref={titulo} tabIndex={-1}>
        Contraseña de «{datos.usuario}»
      </h3>
      <p className="contrasena-temporal">{datos.contrasenaTemporal}</p>
      <p>
        Désela a la persona por un medio privado. <strong>No se volverá a mostrar.</strong> Pídale
        que la cambie en «Mi cuenta» al ingresar.
      </p>
      <div className="fila">
        <button
          type="button"
          className="boton"
          onClick={() =>
            void navigator.clipboard
              ?.writeText(datos.contrasenaTemporal)
              .then(() => setCopiada(true))
          }
        >
          {copiada ? 'Copiada' : 'Copiar'}
        </button>
        <button type="button" className="boton boton--primario" onClick={alCerrar}>
          Ya la entregué
        </button>
      </div>
    </section>
  );
}

/**
 * RF-15 · Administración de usuarios. Nadie se borra: un usuario es autor de
 * registros inmutables. Desactivar, cambiar el rol o restablecer la
 * contraseña cierra sus sesiones en el acto (por ejemplo, ante un teléfono
 * perdido).
 */
export default function PaginaUsuarios() {
  const { usuario: yo } = useSesion();
  const [usuarios, setUsuarios] = useState<UsuarioAdminVista[] | null>(null);
  const [editando, setEditando] = useState<UsuarioAdminVista | 'nuevo' | null>(null);
  const [confirmar, setConfirmar] = useState<{
    accion: 'restablecer' | 'cerrar' | 'desactivar';
    usuario: UsuarioAdminVista;
  } | null>(null);
  const [entregada, setEntregada] = useState<ContrasenaTemporalVista | null>(null);
  const [mensaje, setMensaje] = useState<Mensaje>(null);
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setUsuarios(await apiJson<UsuarioAdminVista[]>('/usuarios'));
    } catch (e) {
      setMensaje({
        tipo: 'error',
        texto: e instanceof ErrorApi ? e.message : 'No se pudo cargar.',
      });
    }
  }, []);

  useEffect(() => {
    document.title = 'Usuarios · ColmenApp Oro';
    void cargar();
  }, [cargar]);

  const terminar = (texto: string, contrasena?: ContrasenaTemporalVista) => {
    setEditando(null);
    setConfirmar(null);
    setMensaje({ tipo: 'exito', texto });
    if (contrasena) setEntregada(contrasena);
    void cargar();
  };

  const ejecutar = async () => {
    if (!confirmar) return;
    const { accion, usuario: u } = confirmar;
    setOcupado(true);
    setMensaje(null);
    try {
      if (accion === 'restablecer') {
        const r = await apiJson<ContrasenaTemporalVista>(
          `/usuarios/${u.id}/restablecer-contrasena`,
          {
            method: 'POST',
          },
        );
        terminar(`Contraseña de ${u.nombreCompleto} restablecida; sus sesiones se cerraron.`, r);
      } else if (accion === 'cerrar') {
        // Responde 204 sin cuerpo: se usa apiFetch, que no intenta leer JSON.
        await apiFetch(`/usuarios/${u.id}/cerrar-sesiones`, { method: 'POST' });
        terminar(`Se cerraron las sesiones de ${u.nombreCompleto} en todos sus dispositivos.`);
      } else {
        await apiJson(`/usuarios/${u.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ activo: !u.activo }),
        });
        terminar(
          u.activo
            ? `${u.nombreCompleto} quedó desactivado y sin sesiones abiertas.`
            : `${u.nombreCompleto} puede volver a ingresar.`,
        );
      }
    } catch (e) {
      setConfirmar(null);
      setMensaje({
        tipo: 'error',
        texto: e instanceof ErrorApi ? e.message : 'No se pudo completar.',
      });
    } finally {
      setOcupado(false);
    }
  };

  if (!usuarios) {
    return (
      <main id="contenido" className="contenido">
        <PantallaCarga />
      </main>
    );
  }

  const textoConfirmacion = confirmar
    ? confirmar.accion === 'restablecer'
      ? `Se generará una contraseña nueva para ${confirmar.usuario.nombreCompleto} y se cerrarán sus sesiones. Los registros sin enviar de su teléfono no se pierden: se envían cuando vuelva a ingresar.`
      : confirmar.accion === 'cerrar'
        ? `${confirmar.usuario.nombreCompleto} tendrá que ingresar de nuevo en todos sus dispositivos. Úselo, por ejemplo, si perdió el teléfono.`
        : confirmar.usuario.activo
          ? `${confirmar.usuario.nombreCompleto} no podrá ingresar hasta que lo active de nuevo. Sus registros se conservan.`
          : `${confirmar.usuario.nombreCompleto} podrá volver a ingresar con su contraseña.`
    : '';

  return (
    <main id="contenido" className="contenido">
      <div className="fila fila--extremos">
        <h2>Usuarios</h2>
        <button type="button" className="boton" onClick={() => setEditando('nuevo')}>
          Nuevo usuario
        </button>
      </div>

      {mensaje?.tipo === 'error' ? (
        <Aviso tipo="error" rol="alert">
          <p>{mensaje.texto}</p>
        </Aviso>
      ) : mensaje ? (
        <div role="status">
          <Aviso tipo="exito">
            <p>{mensaje.texto}</p>
          </Aviso>
        </div>
      ) : null}

      {entregada ? (
        <ContrasenaEntregada datos={entregada} alCerrar={() => setEntregada(null)} />
      ) : null}

      {editando ? (
        <FormularioUsuario
          key={editando === 'nuevo' ? 'nuevo' : editando.id}
          existente={editando === 'nuevo' ? null : editando}
          esUnoMismo={editando !== 'nuevo' && editando.id === yo?.id}
          alGuardar={terminar}
          alCancelar={() => setEditando(null)}
        />
      ) : null}

      {confirmar ? (
        <Aviso tipo="advertencia" titulo="¿Confirma?">
          <p>{textoConfirmacion}</p>
          <div className="fila aviso__acciones">
            <button
              type="button"
              className={`boton ${confirmar.accion === 'desactivar' && confirmar.usuario.activo ? 'boton--peligro' : 'boton--primario'}`}
              disabled={ocupado}
              onClick={() => void ejecutar()}
            >
              {ocupado ? 'Un momento…' : 'Sí, continuar'}
            </button>
            <button type="button" className="boton" onClick={() => setConfirmar(null)}>
              Cancelar
            </button>
          </div>
        </Aviso>
      ) : null}

      <div className="tabla-contenedor">
        <table className="tabla">
          <caption className="solo-lectores">Usuarios del sistema</caption>
          <thead>
            <tr>
              <th scope="col">Nombre</th>
              <th scope="col">Usuario</th>
              <th scope="col">Rol</th>
              <th scope="col">Teléfono</th>
              <th scope="col">Estado</th>
              <th scope="col">Último ingreso</th>
              <th scope="col">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {usuarios.map((u) => {
              const soyYo = u.id === yo?.id;
              return (
                <tr key={u.id}>
                  <td className="texto-fuerte">
                    {u.nombreCompleto}
                    {soyYo ? <span className="texto-suave"> (usted)</span> : null}
                  </td>
                  <td>{u.usuario}</td>
                  <td>{ETIQUETAS.rol[u.rol]}</td>
                  <td>{u.telefono ?? ''}</td>
                  <td>{u.activo ? 'Activo' : 'Desactivado'}</td>
                  <td className="sin-salto">
                    {u.ultimoAccesoEn ? formatearFechaHora(u.ultimoAccesoEn) : 'Nunca'}
                  </td>
                  <td>
                    <div className="fila fila--compacta">
                      <button type="button" className="boton" onClick={() => setEditando(u)}>
                        Editar<span className="solo-lectores"> a {u.nombreCompleto}</span>
                      </button>
                      {soyYo ? null : (
                        <>
                          <button
                            type="button"
                            className="boton"
                            onClick={() => setConfirmar({ accion: 'restablecer', usuario: u })}
                          >
                            Restablecer contraseña
                            <span className="solo-lectores"> de {u.nombreCompleto}</span>
                          </button>
                          <button
                            type="button"
                            className="boton"
                            onClick={() => setConfirmar({ accion: 'cerrar', usuario: u })}
                          >
                            Cerrar sesiones
                            <span className="solo-lectores"> de {u.nombreCompleto}</span>
                          </button>
                          <button
                            type="button"
                            className="boton"
                            onClick={() => setConfirmar({ accion: 'desactivar', usuario: u })}
                          >
                            {u.activo ? 'Desactivar' : 'Activar'}
                            <span className="solo-lectores"> a {u.nombreCompleto}</span>
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </main>
  );
}
