import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RegistroCampo } from '@colmenapp/shared';
import type { BorradorRegistro } from '../bd-local';
import { useBorrador } from '../borradores';

// IndexedDB en memoria: solo lo que usa el gancho de borradores.
const almacen = vi.hoisted(() => new Map<string, BorradorRegistro>());
const registros = vi.hoisted(() => ({ guardados: [] as unknown[], fallarProximo: false }));
vi.mock('../bd-local', () => ({
  bdLocal: {
    borradores: {
      where: () => ({
        equals: (colmenaId: string) => ({
          toArray: async () => [...almacen.values()].filter((b) => b.colmenaId === colmenaId),
        }),
      }),
      put: async (b: BorradorRegistro) => {
        almacen.set(b.id, structuredClone(b));
      },
      get: async (id: string) => almacen.get(id),
      delete: async (id: string) => {
        almacen.delete(id);
      },
    },
    registros: {
      put: async (r: unknown) => {
        if (registros.fallarProximo) {
          registros.fallarProximo = false;
          throw new Error('QuotaExceededError');
        }
        registros.guardados.push(r);
      },
    },
    // Si algo falla dentro, no se aplica lo que sigue (como una transacción).
    transaction: async (_modo: string, _tablas: unknown, fn: () => Promise<unknown>) => fn(),
  },
}));

async function montar() {
  const gancho = renderHook(() => useBorrador('colmena-1', 'COSECHA'));
  // La búsqueda del borrador previo es asíncrona.
  await act(async () => undefined);
  expect(gancho.result.current.cargado).toBeNull();
  return gancho;
}

const REGISTRO = { tipo: 'COSECHA', idCliente: 'r-1' } as unknown as RegistroCampo;

beforeEach(() => {
  almacen.clear();
  registros.guardados = [];
  registros.fallarProximo = false;
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Borrador de un registro', () => {
  it('se guarda tras una pausa breve mientras se escribe', async () => {
    const { result } = await montar();
    act(() => result.current.guardarPronto({ notas: 'Abej' }));
    expect(almacen.size).toBe(0);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    expect([...almacen.values()][0]?.valores).toEqual({ notas: 'Abej' });
  });

  it('lo que quedaba por guardar se guarda al salir de la pantalla', async () => {
    const { result, unmount } = await montar();
    act(() => result.current.guardarPronto({ notas: 'Abejas tranquilas' }));
    unmount();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect([...almacen.values()][0]?.valores).toEqual({ notas: 'Abejas tranquilas' });
  });

  it('descartar con un guardado en espera no lo revive: ni al vencer la pausa ni al salir', async () => {
    const { result, unmount } = await montar();
    await act(async () => {
      await result.current.guardar({ producto: 'MIEL' });
    });
    expect(almacen.size).toBe(1);

    // Un cambio aún sin guardar y, enseguida, «Sí, descartar».
    act(() => result.current.guardarPronto({ producto: 'MIEL', tipoMiel: 'MULTIFLORAL' }));
    let previo: BorradorRegistro | undefined;
    await act(async () => {
      previo = await result.current.descartar();
    });
    // Devuelve lo guardado, para «Deshacer».
    expect(previo?.valores).toEqual({ producto: 'MIEL' });
    expect(almacen.size).toBe(0);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_000);
    });
    expect(almacen.size).toBe(0);

    // Ni los cambios que lleguen después ni la salida de la pantalla lo reviven.
    act(() => result.current.guardarPronto({ producto: 'POLEN' }));
    unmount();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_000);
    });
    expect(almacen.size).toBe(0);
  });

  it('guardar el registro con una nota aún en espera no deja un borrador que «continuar»', async () => {
    const { result, unmount } = await montar();
    await act(async () => {
      await result.current.guardar({ producto: 'MIEL' });
    });
    // La nota se dicta y, enseguida, «Guardar en BO-2007».
    act(() => result.current.guardarPronto({ producto: 'MIEL', notas: 'Panales sellados' }));
    await act(async () => {
      await result.current.completar(REGISTRO);
    });
    expect(registros.guardados).toHaveLength(1);
    expect(almacen.size).toBe(0);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_000);
    });
    unmount();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_000);
    });
    expect(almacen.size).toBe(0);
  });

  it('si el registro no se pudo guardar, el borrador sigue con lo último capturado', async () => {
    const { result } = await montar();
    await act(async () => {
      await result.current.guardar({ producto: 'MIEL' });
    });
    act(() => result.current.guardarPronto({ producto: 'MIEL', notas: 'Panales sellados' }));
    registros.fallarProximo = true;
    await act(async () => {
      await expect(result.current.completar(REGISTRO)).rejects.toThrow('QuotaExceededError');
    });
    expect(registros.guardados).toHaveLength(0);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    expect([...almacen.values()][0]?.valores).toEqual({
      producto: 'MIEL',
      notas: 'Panales sellados',
    });

    // Y se puede volver a intentar.
    await act(async () => {
      await result.current.completar(REGISTRO);
    });
    expect(registros.guardados).toHaveLength(1);
    expect(almacen.size).toBe(0);
  });

  it('un formulario sin datos no deja borrador que reanudar', async () => {
    const { result } = await montar();
    await act(async () => {
      await result.current.guardar({ notas: '   ', insumos: [] });
    });
    expect(almacen.size).toBe(0);
  });
});
