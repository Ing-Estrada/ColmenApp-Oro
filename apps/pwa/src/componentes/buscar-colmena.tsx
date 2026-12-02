'use client';

import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { bdLocal } from '@/lib/bd-local';
import { vibrar } from '@/lib/hapticos';
import { EnlaceCampo } from './enlace-campo';
import { HojaInferior } from './hoja-inferior';
import { IconoBorrarTecla, IconoLupa, TAMANO_ICONO } from './iconos';

const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;
const MAXIMO_RESULTADOS = 6;

/**
 * Identificar la colmena por su código sin el teclado del sistema, que con
 * guantes es inviable (especificación §2): un teclado numérico de teclas de
 * 64 px filtra mientras se marca. Es la búsqueda de respaldo mientras las
 * colmenas no tengan etiqueta QR (docs/11, puntos que no aplican).
 */
export function BuscarColmena({ apiarioId }: { apiarioId?: string }) {
  const [abierta, setAbierta] = useState(false);
  const [digitos, setDigitos] = useState('');

  const colmenas = useLiveQuery(
    () =>
      apiarioId
        ? bdLocal.colmenas.where('apiarioId').equals(apiarioId).sortBy('codigo')
        : bdLocal.colmenas.orderBy('codigo').toArray(),
    [apiarioId],
  );

  const coincidencias = digitos
    ? (colmenas ?? []).filter((c) => c.codigo.replace(/\D/g, '').includes(digitos))
    : [];

  const marcar = (tecla: string) => {
    vibrar();
    setDigitos((d) => (d + tecla).slice(0, 6));
  };

  return (
    <>
      <button
        type="button"
        className="boton boton--secundario"
        onClick={() => {
          setDigitos('');
          setAbierta(true);
        }}
      >
        <IconoLupa />
        Buscar colmena por número
      </button>
      <HojaInferior
        abierta={abierta}
        titulo="Buscar colmena por número"
        alCerrar={() => setAbierta(false)}
      >
        <p className="busqueda-codigo__valor" aria-live="polite">
          {digitos || <span className="texto-suave">Marque los números del rótulo</span>}
        </p>
        {digitos ? (
          coincidencias.length === 0 ? (
            <p className="texto-medio">Ninguna colmena tiene «{digitos}» en su código.</p>
          ) : (
            <ul className="lista-sin-estilo" aria-label="Colmenas encontradas">
              {coincidencias.slice(0, MAXIMO_RESULTADOS).map((c) => (
                <li key={c.id}>
                  <EnlaceCampo
                    href={`/colmena?id=${c.id}`}
                    className="tarjeta-enlace"
                    onClick={() => setAbierta(false)}
                  >
                    <span className="tarjeta-enlace__cuerpo">
                      <span className="tarjeta-enlace__titulo">{c.codigo}</span>
                      <span className="texto-suave">{c.apiarioNombre}</span>
                    </span>
                  </EnlaceCampo>
                </li>
              ))}
            </ul>
          )
        ) : null}
        <div className="teclado-codigo" role="group" aria-label="Teclado numérico">
          {TECLAS.map((tecla) => (
            <button key={tecla} type="button" className="boton" onClick={() => marcar(tecla)}>
              {tecla}
            </button>
          ))}
          <button
            type="button"
            className="boton"
            onClick={() => setDigitos('')}
            disabled={!digitos}
          >
            Borrar
          </button>
          <button type="button" className="boton" onClick={() => marcar('0')}>
            0
          </button>
          <button
            type="button"
            className="boton"
            aria-label="Borrar el último número"
            onClick={() => setDigitos((d) => d.slice(0, -1))}
            disabled={!digitos}
          >
            <IconoBorrarTecla tamano={TAMANO_ICONO.l} />
          </button>
        </div>
      </HojaInferior>
    </>
  );
}
