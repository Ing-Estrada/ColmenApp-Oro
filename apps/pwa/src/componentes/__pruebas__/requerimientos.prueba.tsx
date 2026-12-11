import { AUTORIZACION_DATOS } from '@colmenapp/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CampoAcompanante, recordarAcompanante } from '../campos';

const sesion = vi.hoisted(() => ({
  aceptarAutorizacion: vi.fn(async () => undefined),
  cerrarSesion: vi.fn(async () => undefined),
}));
const red = vi.hoisted(() => ({ enLinea: true }));
vi.mock('@/lib/sesion', () => ({ useSesion: () => sesion }));
vi.mock('@/lib/conexion', () => ({ useEnLinea: () => red.enLinea }));

const { PantallaAutorizacion } = await import('../autorizacion-datos');

describe('Autorización de datos personales (SRS §7, Ley 1581)', () => {
  beforeEach(() => {
    sesion.aceptarAutorizacion.mockClear();
    red.enLinea = true;
  });

  it('muestra el texto y no deja aceptar sin marcar que lo leyó', async () => {
    render(<PantallaAutorizacion />);
    expect(screen.getByRole('heading', { name: AUTORIZACION_DATOS.titulo })).toBeTruthy();
    const aceptar = screen.getByRole('button', { name: 'Aceptar y continuar' });
    expect((aceptar as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(aceptar);
    await waitFor(() => expect(sesion.aceptarAutorizacion).toHaveBeenCalledTimes(1));
  });

  it('sin señal explica que hace falta conexión y deja posponer al registrador', () => {
    red.enLinea = false;
    const posponer = vi.fn();
    render(<PantallaAutorizacion alPosponer={posponer} />);
    fireEvent.click(screen.getByRole('checkbox'));
    expect(
      (screen.getByRole('button', { name: 'Aceptar y continuar' }) as HTMLButtonElement).disabled,
    ).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Seguir sin enviar' }));
    expect(posponer).toHaveBeenCalled();
  });
});

describe('Acompañante de la visita (RF-01)', () => {
  beforeEach(() => localStorage.clear());

  it('ofrece los acompañantes recientes como botones que se marcan y desmarcan', () => {
    recordarAcompanante('Julián Pérez');
    const cambios: string[] = [];
    const { rerender } = render(<CampoAcompanante valor="" alCambiar={(v) => cambios.push(v)} />);
    const boton = screen.getByRole('button', { name: 'Julián Pérez' });
    expect(boton.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(boton);
    expect(cambios).toEqual(['Julián Pérez']);

    rerender(<CampoAcompanante valor="Julián Pérez" alCambiar={(v) => cambios.push(v)} />);
    fireEvent.click(screen.getByRole('button', { name: 'Julián Pérez' }));
    expect(cambios.at(-1)).toBe('');
  });

  it('deja escribir un nombre nuevo con etiqueta accesible', () => {
    const alCambiar = vi.fn();
    render(<CampoAcompanante valor="" alCambiar={alCambiar} />);
    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Ana' } });
    expect(alCambiar).toHaveBeenCalledWith('Ana');
  });
});
