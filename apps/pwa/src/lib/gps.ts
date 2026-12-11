'use client';

import type { Coordenadas } from '@colmenapp/shared';
import { useEffect, useState } from 'react';
import { UMBRAL_PRECISION_GPS_M } from './entorno';

export type EstadoUbicacion =
  | { readonly estado: 'buscando' }
  | { readonly estado: 'lista'; readonly coordenadas: Coordenadas }
  | { readonly estado: 'imprecisa'; readonly coordenadas: Coordenadas }
  | { readonly estado: 'no-disponible'; readonly motivo: string };

/** Tiempo máximo de búsqueda: el apicultor no debe esperar al GPS (RF-11). */
const ESPERA_MAXIMA_MS = 20_000;

function aCoordenadas(posicion: GeolocationPosition): Coordenadas {
  const { latitude, longitude, accuracy, altitude } = posicion.coords;
  return {
    latitud: latitude,
    longitud: longitude,
    ...(accuracy > 0 && accuracy <= 10_000
      ? { precisionMetros: Math.round(accuracy * 10) / 10 }
      : {}),
    ...(altitude !== null && altitude >= -500 && altitude <= 6_000
      ? { altitudMetros: Math.round(altitude) }
      : {}),
  };
}

/**
 * Captura la ubicación en segundo plano mientras se llena el formulario
 * (RF-11). Conserva la lectura más precisa y se detiene al alcanzar el umbral
 * o al agotar la espera. Nunca bloquea el guardado: sin GPS, el registro se
 * guarda igual sin coordenadas.
 */
export function useUbicacion(): EstadoUbicacion {
  const [ubicacion, setUbicacion] = useState<EstadoUbicacion>({ estado: 'buscando' });

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setUbicacion({ estado: 'no-disponible', motivo: 'Este dispositivo no tiene GPS.' });
      return;
    }

    let mejor: Coordenadas | null = null;
    let vigilancia: number | null = null;

    const detener = () => {
      if (vigilancia !== null) navigator.geolocation.clearWatch(vigilancia);
      vigilancia = null;
    };

    vigilancia = navigator.geolocation.watchPosition(
      (posicion) => {
        const actual = aCoordenadas(posicion);
        if (!mejor || (actual.precisionMetros ?? Infinity) < (mejor.precisionMetros ?? Infinity)) {
          mejor = actual;
        }
        const precisa = (mejor.precisionMetros ?? Infinity) <= UMBRAL_PRECISION_GPS_M;
        setUbicacion({ estado: precisa ? 'lista' : 'imprecisa', coordenadas: mejor });
        if (precisa) detener();
      },
      (error) => {
        if (mejor) return;
        setUbicacion({
          estado: 'no-disponible',
          motivo:
            error.code === error.PERMISSION_DENIED
              ? 'El permiso de ubicación está desactivado.'
              : 'No se obtuvo señal de GPS.',
        });
        detener();
      },
      { enableHighAccuracy: true, maximumAge: 60_000, timeout: ESPERA_MAXIMA_MS },
    );

    const limite = window.setTimeout(() => {
      detener();
      if (!mejor) {
        setUbicacion({ estado: 'no-disponible', motivo: 'No se obtuvo señal de GPS.' });
      }
    }, ESPERA_MAXIMA_MS);

    return () => {
      detener();
      window.clearTimeout(limite);
    };
  }, []);

  return ubicacion;
}
