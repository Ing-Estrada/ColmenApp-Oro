import { describe, expect, it } from 'vitest';
import {
  esquemaRegistroCampo,
  esquemaRegistroCosecha,
  esquemaRegistroDiagnostico,
  esquemaRegistroSanidad,
} from '../registros.js';
import { coordenadaEsVerosimil, distanciaMetros } from '../geolocalizacion.js';
import { rolTienePermiso } from '../autenticacion.js';

const AHORA = new Date().toISOString();
const UUID_A = '7f0b3e2c-2a1d-4c8e-9f3b-6d5a4c3b2a19';
const UUID_B = '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f';

const baseValida = {
  idCliente: UUID_A,
  colmenaId: UUID_B,
  fechaEvento: AHORA,
  capturadoEn: AHORA,
};

describe('RF-01 · registro de diagnóstico', () => {
  const diagnostico = {
    ...baseValida,
    tipo: 'DIAGNOSTICO' as const,
    estadoCamaraCria: 'BUENO' as const,
    numeroCuadros: 8,
    postura: 'BUENA_POSTURA' as const,
    reservasMiel: 'SUFICIENTE' as const,
    temperamento: 'NOBLE' as const,
  };

  it('acepta un diagnóstico completo de campo', () => {
    expect(esquemaRegistroDiagnostico.safeParse(diagnostico).success).toBe(true);
  });

  it('rechaza un número de cuadros no entero', () => {
    const r = esquemaRegistroDiagnostico.safeParse({ ...diagnostico, numeroCuadros: 8.5 });
    expect(r.success).toBe(false);
  });

  it('rechaza una fecha de visita muy adelantada', () => {
    const dentroDeUnaSemana = new Date(Date.now() + 7 * 86_400_000).toISOString();
    const r = esquemaRegistroDiagnostico.safeParse({
      ...diagnostico,
      fechaEvento: dentroDeUnaSemana,
    });
    expect(r.success).toBe(false);
  });

  it('tolera un reloj de dispositivo adelantado unas horas', () => {
    const enDosHoras = new Date(Date.now() + 2 * 3_600_000).toISOString();
    const r = esquemaRegistroDiagnostico.safeParse({ ...diagnostico, fechaEvento: enDosHoras });
    expect(r.success).toBe(true);
  });
});

describe('RF-02 · registro de cosecha', () => {
  const cosechaMiel = {
    ...baseValida,
    tipo: 'COSECHA' as const,
    producto: 'MIEL' as const,
    cantidadKg: 12.5,
    tipoMiel: 'MULTIFLORAL' as const,
  };

  it('exige el tipo de miel cuando el producto es miel', () => {
    const { tipoMiel: _omitido, ...sinTipo } = cosechaMiel;
    expect(esquemaRegistroCosecha.safeParse(sinTipo).success).toBe(false);
  });

  it('prohíbe el tipo de miel cuando el producto es polen', () => {
    const r = esquemaRegistroCosecha.safeParse({
      ...cosechaMiel,
      producto: 'POLEN',
    });
    expect(r.success).toBe(false);
  });

  it('aplica la regla cruzada también al validar por la unión discriminada', () => {
    // Regresión: la unión no debe omitir las reglas que cruzan campos. Este es
    // el camino que usan la cola de sincronización y el borde de la API.
    const { tipoMiel: _omitido, ...sinTipo } = cosechaMiel;
    expect(esquemaRegistroCampo.safeParse(sinTipo).success).toBe(false);
    expect(esquemaRegistroCampo.safeParse(cosechaMiel).success).toBe(true);
  });

  it('rechaza cantidades no positivas', () => {
    expect(esquemaRegistroCosecha.safeParse({ ...cosechaMiel, cantidadKg: 0 }).success).toBe(
      false,
    );
  });
});

describe('RF-03 · registro de sanidad y nutrición', () => {
  it('acepta una aplicación con dosis y unidad', () => {
    const r = esquemaRegistroSanidad.safeParse({
      ...baseValida,
      tipo: 'SANIDAD',
      productoAplicado: 'Ácido oxálico',
      motivo: 'Control de varroa',
      dosis: 3.5,
      unidadDosis: 'GR',
      diasRetiro: 14,
    });
    expect(r.success).toBe(true);
  });

  it('rechaza un motivo vacío', () => {
    const r = esquemaRegistroSanidad.safeParse({
      ...baseValida,
      tipo: 'SANIDAD',
      productoAplicado: 'Jarabe 1:1',
      motivo: '   ',
      dosis: 500,
      unidadDosis: 'ML',
    });
    expect(r.success).toBe(false);
  });
});

describe('Geolocalización en EPSG:4326', () => {
  it('reconoce un punto dentro de Colombia', () => {
    // Vereda Betania, La Argentina, Huila: ubicación aproximada del apiario.
    expect(coordenadaEsVerosimil({ latitud: 2.1986, longitud: -75.9797 })).toBe(true);
  });

  it('marca como inverosímil un punto fuera del país', () => {
    expect(coordenadaEsVerosimil({ latitud: 48.8566, longitud: 2.3522 })).toBe(false);
  });

  it('calcula una distancia corta con error menor al uno por ciento', () => {
    const a = { latitud: 2.1986, longitud: -75.9797 };
    const b = { latitud: 2.1995, longitud: -75.9797 };
    const esperado = 99.8; // ~0,0009° de latitud
    expect(Math.abs(distanciaMetros(a, b) - esperado) / esperado).toBeLessThan(0.01);
  });
});

describe('RNF-04 · matriz de permisos', () => {
  it('ningún rol puede modificar un registro previo', () => {
    expect(rolTienePermiso('REGISTRADOR', 'registro:modificar')).toBe(false);
    expect(rolTienePermiso('ADMINISTRADOR', 'registro:modificar')).toBe(false);
  });

  it('ningún rol puede eliminar un registro', () => {
    expect(rolTienePermiso('REGISTRADOR', 'registro:eliminar')).toBe(false);
    expect(rolTienePermiso('ADMINISTRADOR', 'registro:eliminar')).toBe(false);
  });

  it('solo el administrador exporta reportes', () => {
    expect(rolTienePermiso('ADMINISTRADOR', 'reporte:exportar')).toBe(true);
    expect(rolTienePermiso('REGISTRADOR', 'reporte:exportar')).toBe(false);
  });

  it('solo el registrador crea registros de campo', () => {
    expect(rolTienePermiso('REGISTRADOR', 'registro:crear')).toBe(true);
    expect(rolTienePermiso('ADMINISTRADOR', 'registro:crear')).toBe(false);
  });
});
