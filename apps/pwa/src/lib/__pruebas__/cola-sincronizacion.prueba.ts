import type { ColmenaCampo, Enmienda, RegistroCampo } from '@colmenapp/shared';
import { describe, expect, it, vi } from 'vitest';
import type { AltaColmenaLocal, EnmiendaLocal, EstadoLocal, RegistroLocal } from '../bd-local';

// `armarLote` es puro; la base local no se abre en estas pruebas.
vi.mock('../bd-local', () => ({ bdLocal: {}, obtenerDispositivoId: vi.fn() }));
const { armarLote } = await import('../cola-sincronizacion');

const AHORA = 1_000_000;
let reloj = 0;
const base = (estado: EstadoLocal, reintentarEn: number | null = AHORA) => ({
  estado,
  intentos: 0,
  reintentarEn,
  mensajeError: null,
  creadoEn: (reloj += 1),
  sincronizadoEn: null,
});

const alta = (id: string, estado: EstadoLocal = 'PENDIENTE'): AltaColmenaLocal => ({
  idCliente: id,
  datos: { idCliente: id, apiarioId: 'a', codigo: id, capturadoEn: '' } as ColmenaCampo,
  apiarioNombre: 'El Roble',
  ...base(estado),
});

const registro = (
  id: string,
  colmenaId: string,
  estado: EstadoLocal = 'PENDIENTE',
  reintentarEn: number | null = AHORA,
): RegistroLocal => ({
  idCliente: id,
  datos: { idCliente: id, colmenaId, tipo: 'DIAGNOSTICO' } as RegistroCampo,
  registroIdServidor: null,
  ...base(estado, reintentarEn),
});

const enmienda = (id: string, original: string): EnmiendaLocal => ({
  idCliente: id,
  datos: { idCliente: id, idClienteOriginal: original } as Enmienda,
  ...base('PENDIENTE'),
});

const ids = (l: { idCliente: string }[]) => l.map((e) => e.idCliente);

describe('Armado del lote de sincronización (RF-01, RNF-02)', () => {
  it('envía la colmena nueva junto con los registros que la usan', () => {
    const lote = armarLote(
      { altas: [alta('C-NUEVA')], registros: [registro('r1', 'C-NUEVA')], enmiendas: [] },
      AHORA,
    );
    expect(ids(lote.altas)).toEqual(['C-NUEVA']);
    expect(ids(lote.registros)).toEqual(['r1']);
  });

  it('retiene el registro mientras su colmena nueva espera un reintento', () => {
    const esperando = { ...alta('C-NUEVA'), reintentarEn: AHORA + 60_000 };
    const lote = armarLote(
      {
        altas: [esperando],
        registros: [registro('r1', 'C-NUEVA'), registro('r2', 'C-VIEJA')],
        enmiendas: [],
      },
      AHORA,
    );
    expect(lote.altas).toEqual([]);
    expect(ids(lote.registros)).toEqual(['r2']);
  });

  it('no retiene registros detrás de una alta que el servidor rechazó', () => {
    const lote = armarLote(
      {
        altas: [alta('C-RECHAZADA', 'REQUIERE_REVISION')],
        registros: [registro('r1', 'C-RECHAZADA')],
        enmiendas: [],
      },
      AHORA,
    );
    // Viaja y el servidor explica por qué no lo acepta.
    expect(ids(lote.registros)).toEqual(['r1']);
  });

  it('una corrección espera a su registro original, salvo que viajen juntos', () => {
    const lote = armarLote(
      {
        altas: [],
        registros: [registro('r1', 'C'), registro('r2', 'C', 'PENDIENTE', AHORA + 60_000)],
        enmiendas: [enmienda('e1', 'r1'), enmienda('e2', 'r2')],
      },
      AHORA,
    );
    expect(ids(lote.enmiendas)).toEqual(['e1']);
  });

  it('respeta el tamaño máximo con las altas primero', () => {
    const lote = armarLote(
      {
        altas: [alta('A1'), alta('A2')],
        registros: [registro('r1', 'X'), registro('r2', 'X')],
        enmiendas: [],
      },
      AHORA,
      3,
    );
    expect(ids(lote.altas)).toEqual(['A1', 'A2']);
    expect(ids(lote.registros)).toEqual(['r1']);
  });
});
