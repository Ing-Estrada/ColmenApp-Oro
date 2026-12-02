'use client';

import { useRouter } from 'next/navigation';
import { type FormEvent, useEffect, useState } from 'react';
import { Aviso } from '@/componentes/estado';
import { MarcaHex } from '@/componentes/iconos';
import { rutaInicial } from '@/componentes/protegida';
import { ErrorApi } from '@/lib/api';
import { useSesion } from '@/lib/sesion';

/**
 * Ingreso (RF-06). Es la única pantalla que exige escribir, y se usa una vez
 * al empezar la jornada, antes de ponerse los guantes: la sesión se mantiene
 * después aunque no haya red.
 */
export default function PaginaIngreso() {
  const { usuario, cargando, aviso, iniciarSesion } = useSesion();
  const router = useRouter();
  const [nombre, setNombre] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [mostrar, setMostrar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    document.title = 'Ingresar · ColmenApp Oro';
  }, []);

  useEffect(() => {
    if (!cargando && usuario) router.replace(rutaInicial(usuario.rol));
  }, [cargando, usuario, router]);

  const enviar = async (evento: FormEvent) => {
    evento.preventDefault();
    setError(null);
    if (!nombre.trim() || !contrasena) {
      setError('Escriba su usuario y su contraseña.');
      return;
    }
    setEnviando(true);
    try {
      const u = await iniciarSesion(nombre.trim().toLowerCase(), contrasena);
      router.replace(rutaInicial(u.rol));
    } catch (e) {
      setError(
        e instanceof ErrorApi ? e.message : 'No se pudo ingresar. Intente de nuevo en un momento.',
      );
      setEnviando(false);
    }
  };

  return (
    <main id="contenido" className="ingreso">
      <form className="ingreso__tarjeta" onSubmit={(e) => void enviar(e)} noValidate>
        <div className="ingreso__marca">
          <MarcaHex />
          <div>
            <h1>ColmenApp Oro</h1>
            <p className="texto-suave">Asociación de Apicultores Botón de Oro</p>
          </div>
        </div>

        {aviso ? (
          <Aviso tipo="advertencia">
            <p>{aviso}</p>
          </Aviso>
        ) : null}

        <label className="etiqueta">
          Usuario
          <input
            className="entrada"
            name="usuario"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'error-ingreso' : undefined}
          />
        </label>

        <label className="etiqueta">
          Contraseña
          <input
            className="entrada"
            name="contrasena"
            type={mostrar ? 'text' : 'password'}
            autoComplete="current-password"
            value={contrasena}
            onChange={(e) => setContrasena(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'error-ingreso' : undefined}
          />
        </label>

        <button
          type="button"
          className="boton"
          aria-pressed={mostrar}
          onClick={() => setMostrar((m) => !m)}
        >
          {mostrar ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        </button>

        {error ? (
          <div id="error-ingreso">
            <Aviso tipo="error" rol="alert">
              <p>{error}</p>
            </Aviso>
          </div>
        ) : null}

        <button type="submit" className="boton boton--primario" disabled={enviando}>
          {enviando ? 'Ingresando…' : 'Ingresar'}
        </button>
      </form>
    </main>
  );
}
