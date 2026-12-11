import { describe, expect, it } from 'vitest';
import { PERMISOS, esquemaSesion, rolTienePermiso } from '../autenticacion.js';
import { ORIGEN_COLMENA_CAMPO, esquemaColmenaCampo } from '../colmenas-campo.js';
import {
  MENSAJE_VISITA_PREVIA,
  type ValoresRegistro,
  diaEnColombia,
  evaluarVentanaCorreccion,
} from '../enmiendas.js';
import { cumpleFiltroNumerico, tieneFiltroNumerico } from '../filtros.js';
import { AUTORIZACION_DATOS, esquemaAceptarAutorizacion } from '../privacidad.js';
import { esquemaFiltroRegistros, esquemaRegistroCampo } from '../registros.js';
import { esquemaElementoLote } from '../sincronizacion.js';

const UUID_A = '7f0b3e2c-2a1d-4c8e-9f3b-6d5a4c3b2a19';
const UUID_B = '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f';
const AHORA = new Date().toISOString();

describe('RF-01 · colmena marcada en la visita inicial', () => {
  const alta = {
    idCliente: UUID_A,
    apiarioId: UUID_B,
    codigo: ' bo-13 ',
    capturadoEn: AHORA,
    coordenadas: { latitud: 2.13, longitud: -75.98, precisionMetros: 8 },
  };

  it('acepta el alta y normaliza el código a mayúsculas', () => {
    const r = esquemaColmenaCampo.parse(alta);
    expect(r.codigo).toBe('BO-13');
  });

  it('rechaza un código vacío o con símbolos', () => {
    expect(esquemaColmenaCampo.safeParse({ ...alta, codigo: '  ' }).success).toBe(false);
    expect(esquemaColmenaCampo.safeParse({ ...alta, codigo: 'BO/13' }).success).toBe(false);
  });

  it('viaja en el lote como operación CREAR_COLMENA', () => {
    const r = esquemaElementoLote.safeParse({ operacion: 'CREAR_COLMENA', datos: alta });
    expect(r.success).toBe(true);
  });

  it('solo el registrador puede marcar colmenas en campo', () => {
    expect(rolTienePermiso('REGISTRADOR', 'colmena:marcar-en-campo')).toBe(true);
    expect(rolTienePermiso('ADMINISTRADOR', 'colmena:marcar-en-campo')).toBe(false);
    // Cambiar o retirar una colmena sigue siendo del administrador.
    expect(PERMISOS['colmena:administrar']).toEqual(['ADMINISTRADOR']);
    expect(ORIGEN_COLMENA_CAMPO.length).toBeGreaterThan(0);
  });
});

describe('RF-01 y RF-03 · acompañante de la visita', () => {
  const base = {
    idCliente: UUID_A,
    colmenaId: UUID_B,
    fechaEvento: AHORA,
    capturadoEn: AHORA,
    tipo: 'SANIDAD',
    productoAplicado: 'Timol',
    motivo: 'Varroa',
    dosis: 15,
    unidadDosis: 'GR',
  };

  it('es opcional', () => {
    expect(esquemaRegistroCampo.safeParse(base).success).toBe(true);
  });

  it('se guarda sin espacios sobrantes', () => {
    const r = esquemaRegistroCampo.parse({ ...base, acompanante: '  Julián Pérez ' });
    expect(r.acompanante).toBe('Julián Pérez');
  });

  it('rechaza un nombre de más de 120 caracteres', () => {
    expect(esquemaRegistroCampo.safeParse({ ...base, acompanante: 'a'.repeat(121) }).success).toBe(
      false,
    );
  });
});

describe('RF-04 · filtros numéricos sobre valores vigentes', () => {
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
  const cosecha: ValoresRegistro = {
    tipo: 'COSECHA',
    producto: 'MIEL',
    cantidadKg: 12.5,
    tipoMiel: 'MULTIFLORAL',
    notas: null,
  };
  const sanidad: ValoresRegistro = {
    tipo: 'SANIDAD',
    productoAplicado: 'Timol',
    motivo: 'Varroa',
    dosis: 15,
    unidadDosis: 'GR',
    diasRetiro: null,
    notas: null,
  };

  it('convierte los límites que llegan como texto en la URL', () => {
    const f = esquemaFiltroRegistros.parse({ kgMin: '10', cuadrosMax: '8' });
    expect(f.kgMin).toBe(10);
    expect(f.cuadrosMax).toBe(8);
    expect(tieneFiltroNumerico(f)).toBe(true);
    expect(tieneFiltroNumerico(esquemaFiltroRegistros.parse({}))).toBe(false);
  });

  it('rechaza límites negativos o que no son números', () => {
    expect(esquemaFiltroRegistros.safeParse({ kgMin: '-1' }).success).toBe(false);
    expect(esquemaFiltroRegistros.safeParse({ dosisMax: 'mucho' }).success).toBe(false);
  });

  it('incluye los bordes del rango', () => {
    expect(cumpleFiltroNumerico(cosecha, { kgMin: 12.5, kgMax: 12.5 })).toBe(true);
    expect(cumpleFiltroNumerico(diagnostico, { cuadrosMin: 10 })).toBe(true);
    expect(cumpleFiltroNumerico(diagnostico, { cuadrosMin: 11 })).toBe(false);
    expect(cumpleFiltroNumerico(sanidad, { dosisMax: 14 })).toBe(false);
  });

  it('un límite de un dato que el tipo no tiene excluye el registro', () => {
    expect(cumpleFiltroNumerico(diagnostico, { kgMin: 1 })).toBe(false);
    expect(cumpleFiltroNumerico(cosecha, { cuadrosMax: 40 })).toBe(false);
  });

  it('sin límites no excluye nada', () => {
    expect(cumpleFiltroNumerico(sanidad, {})).toBe(true);
  });
});

describe('RF-07 · ventana de corrección: solo la visita del mismo día', () => {
  it('cuenta el día en la hora de Colombia, no en UTC', () => {
    // 7 p. m. del 10 en Bogotá ya es el 11 en UTC.
    expect(diaEnColombia('2026-12-11T00:30:00Z')).toBe('2026-12-10');
  });

  it('permite corregir el mismo día de la visita', () => {
    const r = evaluarVentanaCorreccion({
      fechaEventoOriginal: '2026-12-10T13:00:00-05:00',
      capturadaEn: '2026-12-10T16:20:00-05:00',
    });
    expect(r.permitida).toBe(true);
  });

  it('rechaza corregir lo anotado en una visita previa', () => {
    const r = evaluarVentanaCorreccion({
      fechaEventoOriginal: '2026-12-10T13:00:00-05:00',
      capturadaEn: '2026-12-11T08:00:00-05:00',
    });
    expect(r).toEqual({ permitida: false, mensaje: MENSAJE_VISITA_PREVIA });
  });

  it('en el servidor, rechaza una corrección con el reloj del teléfono adelantado', () => {
    const r = evaluarVentanaCorreccion({
      fechaEventoOriginal: '2026-12-10T13:00:00-05:00',
      capturadaEn: '2026-12-10T18:00:00-05:00',
      recibidaEn: new Date('2026-12-10T14:00:00-05:00'),
    });
    expect(r.permitida).toBe(false);
  });

  it('en el servidor, rechaza una corrección que llega más de 7 días después', () => {
    const r = evaluarVentanaCorreccion({
      fechaEventoOriginal: '2026-12-01T13:00:00-05:00',
      capturadaEn: '2026-12-01T14:00:00-05:00',
      recibidaEn: new Date('2026-12-09T14:00:00-05:00'),
    });
    expect(r.permitida).toBe(false);
  });

  it('en el servidor, acepta una corrección hecha sin señal y enviada al día siguiente', () => {
    const r = evaluarVentanaCorreccion({
      fechaEventoOriginal: '2026-12-10T13:00:00-05:00',
      capturadaEn: '2026-12-10T14:00:00-05:00',
      recibidaEn: new Date('2026-12-11T07:00:00-05:00'),
    });
    expect(r.permitida).toBe(true);
  });
});

describe('Ley 1581 · autorización de datos personales', () => {
  it('solo acepta la versión vigente', () => {
    expect(
      esquemaAceptarAutorizacion.safeParse({ version: AUTORIZACION_DATOS.version }).success,
    ).toBe(true);
    expect(esquemaAceptarAutorizacion.safeParse({ version: '2020-01-01' }).success).toBe(false);
  });

  it('la sesión dice si la autorización está vigente', () => {
    const sesion = {
      tokenAcceso: 'x',
      expiraEn: 1,
      usuario: { id: UUID_A, usuario: 'ana', nombreCompleto: 'Ana', rol: 'REGISTRADOR' },
    };
    expect(esquemaSesion.safeParse(sesion).success).toBe(false);
    expect(
      esquemaSesion.safeParse({
        ...sesion,
        usuario: { ...sesion.usuario, autorizacionDatosVigente: false },
      }).success,
    ).toBe(true);
  });
});
