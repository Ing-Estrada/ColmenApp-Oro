'use client';

import type { ReactNode } from 'react';

/**
 * Campos de los formularios del panel del administrador (RF-14, RF-15).
 * El panel se usa en escritorio y con conexión, de modo que aquí sí se
 * escribe; las etiquetas son explícitas y cada error va junto a su campo
 * (WCAG 3.3.1).
 */
export function CampoPanel({
  id,
  etiqueta,
  error,
  ayuda,
  children,
}: {
  id: string;
  etiqueta: string;
  error?: string | undefined;
  ayuda?: string;
  children: ReactNode;
}) {
  return (
    <div className="etiqueta">
      <label htmlFor={id}>{etiqueta}</label>
      {children}
      {ayuda ? <span className="campo__ayuda">{ayuda}</span> : null}
      {error ? (
        <span id={`${id}-error`} className="campo__error">
          {error}
        </span>
      ) : null}
    </div>
  );
}

export function EntradaTexto({
  id,
  etiqueta,
  valor,
  alCambiar,
  error,
  ayuda,
  requerido = false,
  tipo = 'text',
  maximo,
  autocompletar = 'off',
}: {
  id: string;
  etiqueta: string;
  valor: string;
  alCambiar: (v: string) => void;
  error?: string | undefined;
  ayuda?: string;
  requerido?: boolean;
  tipo?: 'text' | 'date' | 'tel' | 'number';
  maximo?: number;
  autocompletar?: string;
}) {
  return (
    <CampoPanel
      id={id}
      etiqueta={requerido ? `${etiqueta} *` : etiqueta}
      error={error}
      {...(ayuda ? { ayuda } : {})}
    >
      {/* Los números van en un campo de texto con teclado decimal: un campo
          `type="number"` rechaza la coma decimal («2,2041») según el idioma
          del navegador, y en Colombia es la forma habitual de escribirlos.
          `numeroOpcional` acepta coma o punto. */}
      <input
        id={id}
        className="entrada"
        type={tipo === 'number' ? 'text' : tipo}
        value={valor}
        onChange={(e) => alCambiar(e.target.value)}
        required={requerido}
        maxLength={maximo}
        autoComplete={autocompletar}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        {...(tipo === 'number' ? { inputMode: 'decimal' as const } : {})}
      />
    </CampoPanel>
  );
}

/** «» → null; «4,5» → 4.5. Devuelve NaN si no es un número. */
export function numeroOpcional(texto: string): number | null {
  const limpio = texto.trim().replace(',', '.');
  return limpio === '' ? null : Number(limpio);
}

export function textoOpcional(texto: string): string | null {
  return texto.trim() || null;
}
