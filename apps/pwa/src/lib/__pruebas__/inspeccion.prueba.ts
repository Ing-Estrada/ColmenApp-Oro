import { esquemaRegistroCampo } from '@colmenapp/shared';
import { describe, expect, it } from 'vitest';
import { tieneDatos } from '../borradores';
import {
  PASOS_INSPECCION,
  TOTAL_PASOS,
  type ValoresInspeccion,
  aRegistroDiagnostico,
  pasoValido,
  pasosFaltantes,
  primerPasoPendiente,
  respuestasDadas,
} from '../inspeccion';

const COMPLETO: ValoresInspeccion = {
  estadoCamaraCria: 'BUENO',
  numeroCuadros: 9,
  postura: 'BUENA_POSTURA',
  reservasMiel: 'SUFICIENTE',
  temperamento: 'NOBLE',
};

describe('Inspección por pasos', () => {
  it('tiene seis pasos y solo el cierre es opcional', () => {
    expect(TOTAL_PASOS).toBe(6);
    expect(PASOS_INSPECCION.map((p) => p.clave)).toEqual([
      'estadoCamaraCria',
      'numeroCuadros',
      'postura',
      'reservasMiel',
      'temperamento',
      'cierre',
    ]);
    // Las escalas avanzan solas al elegir: no se añaden toques (RNF-11).
    expect(PASOS_INSPECCION.filter((p) => p.avanzaAlElegir).map((p) => p.clave)).toEqual([
      'estadoCamaraCria',
      'postura',
      'reservasMiel',
      'temperamento',
    ]);
  });

  it('se reanuda en el primer paso sin respuesta', () => {
    expect(primerPasoPendiente({})).toBe(1);
    expect(primerPasoPendiente({ estadoCamaraCria: 'BUENO', numeroCuadros: 8 })).toBe(3);
    expect(primerPasoPendiente(COMPLETO)).toBe(6);
  });

  it('un conteo de cero cuadros cuenta como respuesta', () => {
    expect(primerPasoPendiente({ estadoCamaraCria: 'MALO', numeroCuadros: 0 })).toBe(3);
  });

  it('no deja saltar a un paso posterior al primero sin responder', () => {
    const v = { estadoCamaraCria: 'BUENO' } as const;
    expect(pasoValido(6, v)).toBe(2);
    expect(pasoValido(1, v)).toBe(1);
    expect(pasoValido(null, v)).toBe(2);
    expect(pasoValido(-3, v)).toBe(2);
    expect(pasoValido(4, COMPLETO)).toBe(4);
  });

  it('nombra los pasos que faltan para el resumen', () => {
    expect(pasosFaltantes({ estadoCamaraCria: 'BUENO' }).map((p) => p.titulo)).toEqual([
      'Cuadros',
      'Postura',
      'Reservas de miel',
      'Temperamento',
    ]);
    expect(pasosFaltantes(COMPLETO)).toEqual([]);
    expect(respuestasDadas(COMPLETO)).toBe(5);
  });

  it('arma un registro válido con la fecha de inicio de la visita, no la del guardado', () => {
    const inicio = new Date(Date.now() - 2 * 3_600_000).toISOString();
    const registro = aRegistroDiagnostico(
      {
        id: '7f0b3e2c-2a1d-4c8e-9f3b-6d5a4c3b2a19',
        colmenaId: '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f',
        iniciadoEn: inicio,
        coordenadas: null,
        valores: {
          ...COMPLETO,
          faltantes: ['Tapa'],
          notas: '  revisar piso  ',
          acompanante: ' Julián Pérez ',
        },
      },
      new Date(),
    );
    expect(registro.fechaEvento).toBe(inicio);
    expect(registro.notas).toBe('revisar piso');
    expect(registro.acompanante).toBe('Julián Pérez');
    expect(registro).not.toHaveProperty('coordenadas');
    expect(esquemaRegistroCampo.safeParse(registro).success).toBe(true);
  });

  it('un borrador sin datos no se ofrece reanudar', () => {
    expect(tieneDatos({})).toBe(false);
    expect(tieneDatos({ notas: '   ', faltantes: [] })).toBe(false);
    expect(tieneDatos({ numeroCuadros: 0 })).toBe(true);
    expect(tieneDatos({ estadoCamaraCria: 'BUENO' })).toBe(true);
  });
});
