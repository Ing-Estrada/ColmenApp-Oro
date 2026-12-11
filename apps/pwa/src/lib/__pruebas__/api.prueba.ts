import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { alCaducarSesion, refrescarSesion } from '../api';

const SESION = {
  tokenAcceso: 'acceso-nuevo',
  expiraEn: Date.now() + 15 * 60_000,
  usuario: {
    id: '7a1f6a52-9d7e-4b8e-9b55-3f0f4c1c2d11',
    usuario: 'registrador',
    nombreCompleto: 'Registrador de prueba',
    rol: 'REGISTRADOR',
    autorizacionDatosVigente: true,
  },
};

const respuesta = (estado: number, cuerpo: unknown = {}) =>
  new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: { 'Content-Type': 'application/json' },
  });

let caducada: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.useFakeTimers();
  caducada = vi.fn();
  alCaducarSesion(caducada);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('Refresco de la sesión', () => {
  it('sobrevive a que la página se recargue en pleno refresco (keepalive)', async () => {
    const pedir = vi.fn(async () => respuesta(200, SESION));
    vi.stubGlobal('fetch', pedir);
    await expect(refrescarSesion()).resolves.toMatchObject({ tokenAcceso: 'acceso-nuevo' });
    expect(pedir).toHaveBeenCalledWith(
      expect.stringMatching(/\/auth\/refresco$/),
      expect.objectContaining({ method: 'POST', credentials: 'include', keepalive: true }),
    );
  });

  it('un 401 por carrera con otra carga de la página se reintenta una vez y la sesión sigue', async () => {
    const pedir = vi
      .fn()
      .mockResolvedValueOnce(respuesta(401))
      .mockResolvedValueOnce(respuesta(200, SESION));
    vi.stubGlobal('fetch', pedir);
    const resultado = refrescarSesion();
    await vi.advanceTimersByTimeAsync(1_000);
    await expect(resultado).resolves.toMatchObject({ tokenAcceso: 'acceso-nuevo' });
    expect(pedir).toHaveBeenCalledTimes(2);
    expect(caducada).not.toHaveBeenCalled();
  });

  it('si el reintento también es rechazado, la sesión terminó y se avisa una sola vez', async () => {
    const pedir = vi.fn(async () => respuesta(401));
    vi.stubGlobal('fetch', pedir);
    const resultado = refrescarSesion();
    await vi.advanceTimersByTimeAsync(1_000);
    await expect(resultado).resolves.toBeNull();
    expect(pedir).toHaveBeenCalledTimes(2);
    expect(caducada).toHaveBeenCalledTimes(1);
  });

  it('sin red no da la sesión por terminada: lo guardado en el teléfono sigue esperando', async () => {
    const pedir = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    vi.stubGlobal('fetch', pedir);
    await expect(refrescarSesion()).resolves.toBeNull();
    expect(pedir).toHaveBeenCalledTimes(1);
    expect(caducada).not.toHaveBeenCalled();
  });
});
