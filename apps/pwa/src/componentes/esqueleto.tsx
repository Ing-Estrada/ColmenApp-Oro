'use client';

import { useRetraso } from './estado';

/**
 * Esqueletos de carga con la estructura real de cada pantalla (especificación
 * §4 y §5). Solo aparecen si la carga pasa de 300 ms; antes no se pinta nada,
 * para no destellar en las cargas desde el dispositivo, que suelen ser
 * inmediatas. Con movimiento reducido, sin brillo.
 */
export function Esqueleto({
  forma,
  texto = 'Cargando…',
}: {
  forma: 'lista' | 'rejilla' | 'linea-tiempo' | 'formulario';
  texto?: string;
}) {
  const visible = useRetraso(300);
  if (!visible) return null;

  let bloques;
  if (forma === 'rejilla') {
    bloques = (
      <div className="esqueleto__rejilla">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="esqueleto__bloque esqueleto__bloque--celda" />
        ))}
      </div>
    );
  } else if (forma === 'formulario') {
    bloques = (
      <>
        <div className="esqueleto__bloque esqueleto__bloque--linea" />
        <div className="esqueleto__rejilla">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="esqueleto__bloque esqueleto__bloque--tarjeta" />
          ))}
        </div>
      </>
    );
  } else {
    const cantidad = forma === 'linea-tiempo' ? 3 : 2;
    bloques = Array.from({ length: cantidad }, (_, i) => (
      <div key={i} className="pila pila--compacta">
        {forma === 'linea-tiempo' ? (
          <div className="esqueleto__bloque esqueleto__bloque--linea" />
        ) : null}
        <div className="esqueleto__bloque esqueleto__bloque--tarjeta" />
      </div>
    ));
  }

  return (
    <div className="esqueleto" role="status" aria-busy="true">
      <span className="solo-lectores">{texto}</span>
      {bloques}
    </div>
  );
}
