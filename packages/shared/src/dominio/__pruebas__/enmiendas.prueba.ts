import { describe, expect, it } from 'vitest';
import {
  type ValoresRegistro,
  aplicarCorrecciones,
  describirCambio,
  esquemaEnmienda,
  validarCorreccion,
  valoresDeRegistro,
} from '../enmiendas.js';
import { esquemaElementoLote } from '../sincronizacion.js';

const AHORA = new Date().toISOString();
const UUID_A = '7f0b3e2c-2a1d-4c8e-9f3b-6d5a4c3b2a19';
const UUID_B = '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f';

const diagnostico: ValoresRegistro = {
  tipo: 'DIAGNOSTICO',
  estadoCamaraCria: 'BUENO',
  numeroCuadros: 10,
  postura: 'BUENA_POSTURA',
  reservasMiel: 'SUFICIENTE',
  temperamento: 'NOBLE',
  faltantes: [],
  notas: null,
};

const cosechaMiel: ValoresRegistro = {
  tipo: 'COSECHA',
  producto: 'MIEL',
  cantidadKg: 4.1,
  tipoMiel: 'MULTIFLORAL',
  notas: null,
};

describe('RF-07 · contrato de la enmienda', () => {
  const enmienda = {
    idCliente: UUID_A,
    idClienteOriginal: UUID_B,
    motivo: 'Conté mal los cuadros',
    capturadoEn: AHORA,
    correcciones: { numeroCuadros: 8 },
  };

  it('acepta una enmienda con motivo y al menos un dato', () => {
    expect(esquemaEnmienda.safeParse(enmienda).success).toBe(true);
    expect(
      esquemaElementoLote.safeParse({ operacion: 'ENMENDAR_REGISTRO', datos: enmienda }).success,
    ).toBe(true);
  });

  it('exige el motivo', () => {
    expect(esquemaEnmienda.safeParse({ ...enmienda, motivo: '  ' }).success).toBe(false);
  });

  it('rechaza una enmienda sin datos corregidos', () => {
    expect(esquemaEnmienda.safeParse({ ...enmienda, correcciones: {} }).success).toBe(false);
  });
});

describe('RF-07 · validación de la corrección contra el registro', () => {
  it('acepta un cambio válido y conserva solo lo que cambia', () => {
    const r = validarCorreccion(diagnostico, { numeroCuadros: 8, temperamento: 'NOBLE' });
    expect(r.valido).toBe(true);
    if (!r.valido) return;
    expect(r.correcciones).toEqual({ numeroCuadros: 8 });
    expect(r.cambios).toEqual([{ campo: 'numeroCuadros', anterior: 10, nuevo: 8 }]);
    expect(r.valores).toMatchObject({ numeroCuadros: 8, temperamento: 'NOBLE' });
  });

  it('aplica a la corrección la misma regla que al registro original', () => {
    const r = validarCorreccion(diagnostico, { numeroCuadros: 55 });
    expect(r.valido).toBe(false);
    if (r.valido) return;
    expect(r.mensaje).toMatch(/Número de cuadros/);
  });

  it('rechaza corregir campos que no son observaciones', () => {
    for (const campo of ['colmenaId', 'fechaEvento', 'tipo', 'registradoPorId']) {
      const r = validarCorreccion(diagnostico, { [campo]: 'x' });
      expect(r.valido, campo).toBe(false);
    }
  });

  it('rechaza un campo de otro tipo de registro', () => {
    expect(validarCorreccion(diagnostico, { cantidadKg: 3 }).valido).toBe(false);
  });

  it('rechaza una corrección que no cambia nada', () => {
    const r = validarCorreccion(diagnostico, { numeroCuadros: 10 });
    expect(r.valido).toBe(false);
  });

  it('mantiene la regla cruzada producto/tipo de miel', () => {
    // Pasar de miel a polen sin borrar el tipo de miel deja un registro incoherente.
    expect(validarCorreccion(cosechaMiel, { producto: 'POLEN' }).valido).toBe(false);
    expect(validarCorreccion(cosechaMiel, { producto: 'POLEN', tipoMiel: null }).valido).toBe(
      true,
    );
    // Y al revés: de polen a miel exige el tipo.
    const polen: ValoresRegistro = { ...cosechaMiel, producto: 'POLEN', tipoMiel: null };
    expect(validarCorreccion(polen, { producto: 'MIEL' }).valido).toBe(false);
  });

  it('permite borrar una nota con null', () => {
    const conNota: ValoresRegistro = { ...diagnostico, notas: 'Revisar piso' };
    const r = validarCorreccion(conNota, { notas: null });
    expect(r.valido).toBe(true);
  });
});

describe('RF-07 · aplicación en orden', () => {
  it('aplica las enmiendas en secuencia y reporta el valor anterior a cada una', () => {
    const { valores, cambios } = aplicarCorrecciones(diagnostico, [
      { correcciones: { numeroCuadros: 8 } },
      { correcciones: { numeroCuadros: 9, temperamento: 'DEFENSIVO' } },
    ]);
    expect(valores).toMatchObject({ numeroCuadros: 9, temperamento: 'DEFENSIVO' });
    expect(cambios[1]).toContainEqual({ campo: 'numeroCuadros', anterior: 8, nuevo: 9 });
  });

  it('ignora campos no corregibles aunque estén guardados', () => {
    const { valores } = aplicarCorrecciones(diagnostico, [
      { correcciones: { tipo: 'COSECHA', numeroCuadros: 7 } },
    ]);
    expect(valores.tipo).toBe('DIAGNOSTICO');
  });

  it('describe el cambio en el español del apicultor', () => {
    expect(
      describirCambio({ campo: 'temperamento', anterior: 'NOBLE', nuevo: 'ALTAMENTE_DEFENSIVO' }),
    ).toBe('Temperamento: Noble → Altamente defensivo');
  });

  it('normaliza los opcionales de un registro del dispositivo', () => {
    const v = valoresDeRegistro({
      idCliente: UUID_A,
      colmenaId: UUID_B,
      fechaEvento: AHORA,
      capturadoEn: AHORA,
      tipo: 'SANIDAD',
      productoAplicado: 'Timol',
      motivo: 'Varroa',
      dosis: 2,
      unidadDosis: 'GR',
    });
    expect(v).toMatchObject({ diasRetiro: null, notas: null });
  });
});
