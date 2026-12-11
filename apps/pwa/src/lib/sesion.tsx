'use client';

import { AUTORIZACION_DATOS, type UsuarioSesion } from '@colmenapp/shared';
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  alCaducarSesion,
  apiJson,
  cerrarSesionApi,
  iniciarSesionApi,
  obtenerTokenAcceso,
  refrescarSesion,
} from './api';
import { solicitarAlmacenamientoPersistente } from './bd-local';
import {
  actualizarCatalogoSiCorresponde,
  borrarPerfil,
  descargarCatalogo,
  guardarPerfil,
  leerPerfil,
} from './catalogo';
import { iniciarSincronizacionAutomatica, sincronizar } from './cola-sincronizacion';

interface ValorSesion {
  readonly usuario: UsuarioSesion | null;
  readonly cargando: boolean;
  /** Mensaje para la pantalla de ingreso, por ejemplo tras caducar la sesión. */
  readonly aviso: string | null;
  iniciarSesion(usuario: string, contrasena: string): Promise<UsuarioSesion>;
  cerrarSesion(): Promise<void>;
  /** Acepta la autorización de datos personales vigente (RNF-12). Requiere red. */
  aceptarAutorizacion(): Promise<void>;
}

const ContextoSesion = createContext<ValorSesion | null>(null);

/**
 * Sesión de la PWA (RF-06).
 *
 * El perfil se guarda en el dispositivo para que la aplicación abra sin red
 * durante toda la jornada; el token de acceso se renueva cuando vuelve la
 * conexión. Si el servidor declara la sesión terminada (contraseña cambiada,
 * cierre remoto), se vuelve a la pantalla de ingreso, pero los registros
 * guardados en el dispositivo no se tocan: se enviarán tras el nuevo ingreso.
 */
export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<UsuarioSesion | null>(null);
  const [cargando, setCargando] = useState(true);
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;

    alCaducarSesion(() => {
      void borrarPerfil();
      setUsuario(null);
      setAviso(
        'Su sesión terminó. Ingrese de nuevo: los registros guardados en este ' +
          'dispositivo se enviarán después.',
      );
    });

    void (async () => {
      const perfil = await leerPerfil();
      if (!vigente) return;
      setUsuario(perfil);
      setCargando(false);

      if (perfil && navigator.onLine) {
        const sesion = await refrescarSesion();
        if (sesion && vigente) {
          setUsuario(sesion.usuario);
          await guardarPerfil(sesion.usuario);
        }
      }
    })();

    return () => {
      vigente = false;
    };
  }, []);

  // La sincronización y la actualización del catálogo corren solo para quien
  // registra en campo; el administrador trabaja en línea desde el panel.
  useEffect(() => {
    if (usuario?.rol !== 'REGISTRADOR') return;

    const detener = iniciarSincronizacionAutomatica(obtenerTokenAcceso);
    const actualizar = () => void actualizarCatalogoSiCorresponde();
    actualizar();
    window.addEventListener('online', actualizar);

    return () => {
      detener();
      window.removeEventListener('online', actualizar);
    };
  }, [usuario?.rol]);

  const iniciarSesion = useCallback(async (nombre: string, contrasena: string) => {
    const sesion = await iniciarSesionApi(nombre, contrasena);
    await guardarPerfil(sesion.usuario);
    setAviso(null);

    if (sesion.usuario.rol === 'REGISTRADOR') {
      await solicitarAlmacenamientoPersistente();
      try {
        await descargarCatalogo();
      } catch {
        // Se reintenta en segundo plano; no impide entrar.
      }
    }

    setUsuario(sesion.usuario);
    return sesion.usuario;
  }, []);

  const cerrarSesion = useCallback(async () => {
    await cerrarSesionApi();
    await borrarPerfil();
    setUsuario(null);
    setAviso(null);
  }, []);

  const aceptarAutorizacion = useCallback(async () => {
    const actualizado = await apiJson<UsuarioSesion>('/auth/autorizacion-datos', {
      method: 'POST',
      body: JSON.stringify({ version: AUTORIZACION_DATOS.version }),
    });
    await guardarPerfil(actualizado);
    setUsuario(actualizado);
    // Lo capturado mientras faltaba la autorización sale ahora.
    if (actualizado.rol === 'REGISTRADOR') void sincronizar(obtenerTokenAcceso);
  }, []);

  const valor = useMemo(
    () => ({ usuario, cargando, aviso, iniciarSesion, cerrarSesion, aceptarAutorizacion }),
    [usuario, cargando, aviso, iniciarSesion, cerrarSesion, aceptarAutorizacion],
  );

  return <ContextoSesion.Provider value={valor}>{children}</ContextoSesion.Provider>;
}

export function useSesion(): ValorSesion {
  const valor = useContext(ContextoSesion);
  if (!valor) throw new Error('useSesion debe usarse dentro de ProveedorSesion');
  return valor;
}
