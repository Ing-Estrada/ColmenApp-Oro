import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { EstadoEnvio } from '../estado-envio';

const BASE = {
  porEnviar: 0,
  revision: 0,
  inspecciones: 0,
  cosechas: 0,
  sanidad: 0,
  correcciones: 0,
  colmenasNuevas: 0,
};
const cola = vi.hoisted(() => ({ actual: {} as Record<string, number> }));

vi.mock('dexie-react-hooks', () => ({ useLiveQuery: () => cola.actual }));
vi.mock('@/lib/cola-sincronizacion', () => ({ resumenCola: vi.fn(), enviarAhora: vi.fn() }));
vi.mock('@/lib/conexion', () => ({ useEnLinea: () => true }));
vi.mock('@/lib/api', () => ({ obtenerTokenAcceso: vi.fn() }));
vi.mock('next/link', () => ({
  default: ({ href, children, ...resto }: { href: string; children: ReactNode }) => (
    <a href={href} {...resto}>
      {children}
    </a>
  ),
}));

describe('Estado de envío en la franja superior', () => {
  it.each([
    [{}, 'Al día', 'Todo está enviado.'],
    [{ porEnviar: 1 }, '1 pendiente', '1 registro pendiente de enviar.'],
    [{ porEnviar: 3 }, '3 pendientes', '3 registros pendientes de enviar.'],
    [{ porEnviar: 2, revision: 1 }, '1 por revisar', '1 registro requiere revisión.'],
  ])(
    '%o: el nombre accesible empieza con lo que se ve (WCAG 2.5.3)',
    (estado, visible, detalle) => {
      cola.actual = { ...BASE, ...estado };
      render(<EstadoEnvio />);
      const boton = screen.getByRole('button', {
        name: `${visible}. ${detalle} Ver detalle y enviar.`,
      });
      // Lo visible (la cifra y, en pantallas anchas, la palabra) es el comienzo del nombre.
      expect(boton.textContent?.replace(/\s+/g, ' ').trim()).toBe(visible);
    },
  );
});
