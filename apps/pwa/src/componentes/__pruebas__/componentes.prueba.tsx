import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { cerrarAviso, mostrarAviso } from '@/lib/avisos';
import { AvisoTemporalVisible } from '../aviso-temporal';
import { GrupoOpciones } from '../campos';
import { HojaInferior } from '../hoja-inferior';
import { IconoNivel } from '../iconos';
import { Migas } from '../migas';
import { IndicadorPasos, SelloGuardado } from '../pasos';

// Fuera de Next.js, un enlace es un <a> sin más.
vi.mock('next/link', () => ({
  default: ({ href, children, ...resto }: { href: string; children: ReactNode }) => (
    <a href={href} {...resto}>
      {children}
    </a>
  ),
}));

const MIGAS = [
  { etiqueta: 'Apiarios', href: '/' },
  { etiqueta: 'Apiario Dos', href: '/apiario?id=a' },
  { etiqueta: 'BO-2007', href: '/colmena?id=c' },
  { etiqueta: 'Inspección' },
];

describe('Migas de pan', () => {
  it('marcan el nivel actual y llevan un botón para volver al padre', () => {
    render(<Migas migas={MIGAS} />);
    expect(screen.getByText('Inspección').getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: 'Volver a BO-2007' }).getAttribute('href')).toBe(
      '/colmena?id=c',
    );
    expect(screen.getByRole('navigation', { name: 'Ubicación' })).toBeTruthy();
  });

  it('en móvil ocultan los niveles anteriores al padre y los resumen en «…»', () => {
    render(<Migas migas={MIGAS} />);
    const resumen = screen.getByRole('link', { name: 'Ir a Apiarios' });
    expect(resumen.closest('li')?.className).toContain('migas__elemento--resumen');
    const apiario = screen.getByRole('link', { name: 'Apiario Dos' });
    expect(apiario.closest('li')?.className).toContain('migas__elemento--oculto-movil');
    const padre = screen.getByRole('link', { name: 'BO-2007' });
    expect(padre.closest('li')?.className).not.toContain('oculto-movil');
  });

  it('una pantalla puede interceptar la salida (inspección a medio hacer)', () => {
    const interceptar = vi.fn(() => true);
    render(<Migas migas={MIGAS} interceptarSalida={interceptar} />);
    const evento = fireEvent.click(screen.getByRole('link', { name: 'Volver a BO-2007' }));
    expect(interceptar).toHaveBeenCalledWith('/colmena?id=c');
    expect(evento).toBe(false); // preventDefault: no navega
  });

  it('en una sección raíz no hay botón de volver', () => {
    render(<Migas migas={[{ etiqueta: 'Actividades' }]} />);
    expect(screen.queryByRole('link', { name: /Volver/ })).toBeNull();
    expect(screen.getByText('Actividades').getAttribute('aria-current')).toBe('page');
  });
});

describe('Indicador de pasos', () => {
  it('dice cuánto falta y lo expone como barra de progreso', () => {
    render(<IndicadorPasos actual={3} total={6} titulo="Postura" guardadoEn={null} />);
    expect(screen.getByText('Paso 3 de 6 · Postura')).toBeTruthy();
    const barra = screen.getByRole('progressbar', { name: 'Avance de la inspección' });
    expect(barra.getAttribute('aria-valuenow')).toBe('3');
    expect(barra.getAttribute('aria-valuemax')).toBe('6');
  });

  it('el sello dice cuándo se guardó en el teléfono', () => {
    const { rerender } = render(<SelloGuardado guardadoEn={null} />);
    expect(screen.getByRole('status').textContent).toContain('Se guarda en el teléfono al avanzar');
    rerender(<SelloGuardado guardadoEn={new Date('2026-12-01T15:42:00Z').getTime()} />);
    expect(screen.getByRole('status').textContent).toMatch(/Guardado localmente · 10:42/);
  });
});

describe('Hoja inferior', () => {
  it('ofrece siempre un botón de cierre como alternativa al gesto', () => {
    const alCerrar = vi.fn();
    render(
      <HojaInferior abierta titulo="Estado de envío" alCerrar={alCerrar}>
        <p>3 inspecciones</p>
      </HojaInferior>,
    );
    expect(
      screen.getByRole('button', { name: 'Cerrar. También puede deslizar hacia abajo.' }),
    ).toBeTruthy();
    // Con movimiento, la hoja baja y se cierra al terminar la animación.
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    const dialogo = document.querySelector('dialog') as HTMLDialogElement;
    expect(dialogo.className).toContain('hoja--cerrando');
    expect(alCerrar).not.toHaveBeenCalled();
    fireEvent.animationEnd(dialogo);
    expect(alCerrar).toHaveBeenCalledTimes(1);
  });

  it('con movimiento reducido cierra de inmediato', () => {
    document.documentElement.dataset['movimiento'] = 'reducido';
    const alCerrar = vi.fn();
    render(<HojaInferior abierta titulo="Detalle" alCerrar={alCerrar} />);
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(alCerrar).toHaveBeenCalledTimes(1);
  });

  it('se titula con su encabezado y respeta las acciones propias', () => {
    render(
      <HojaInferior
        abierta
        titulo="¿Salir de este registro?"
        alCerrar={() => undefined}
        acciones={<button type="button">Seguir aquí</button>}
      />,
    );
    expect(screen.getByRole('heading', { name: '¿Salir de este registro?' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Seguir aquí' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Cerrar' })).toBeNull();
  });
});

describe('Aviso temporal con «Deshacer»', () => {
  it('ejecuta la acción y desaparece; si no, se va solo a los 5 s', () => {
    vi.useFakeTimers();
    const deshacer = vi.fn();
    render(<AvisoTemporalVisible />);
    act(() =>
      mostrarAviso('Borrador descartado', {
        accion: { etiqueta: 'Deshacer', alActivar: deshacer },
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Deshacer' }));
    expect(deshacer).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Borrador descartado')).toBeNull();

    act(() => mostrarAviso('Borrador descartado'));
    expect(screen.getByText('Borrador descartado')).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(5_000);
    });
    expect(screen.queryByText('Borrador descartado')).toBeNull();
    act(() => cerrarAviso());
    vi.useRealTimers();
  });
});

describe('Opciones con texto e ícono', () => {
  it('muestran el ícono, marcan la elegida y se recorren con las flechas', () => {
    const alCambiar = vi.fn();
    render(
      <GrupoOpciones
        id="reservas"
        etiqueta="¿Cuántas reservas de miel tiene?"
        opciones={['ABUNDANTE', 'SUFICIENTE'] as const}
        etiquetas={{ ABUNDANTE: 'Abundante', SUFICIENTE: 'Suficiente' }}
        iconos={{ ABUNDANTE: <IconoNivel nivel={3} />, SUFICIENTE: <IconoNivel nivel={2} /> }}
        valor="ABUNDANTE"
        alCambiar={alCambiar}
      />,
    );
    const grupo = screen.getByRole('radiogroup', { name: '¿Cuántas reservas de miel tiene?' });
    const [abundante, suficiente] = screen.getAllByRole('radio');
    expect(abundante?.getAttribute('aria-checked')).toBe('true');
    expect(abundante?.className).toContain('opcion--con-icono');
    expect(grupo.querySelectorAll('svg').length).toBeGreaterThanOrEqual(2);
    fireEvent.keyDown(abundante as HTMLElement, { key: 'ArrowRight' });
    expect(alCambiar).toHaveBeenCalledWith('SUFICIENTE');
    fireEvent.click(suficiente as HTMLElement);
    expect(alCambiar).toHaveBeenLastCalledWith('SUFICIENTE');
  });
});
