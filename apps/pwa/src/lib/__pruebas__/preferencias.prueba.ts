import { describe, expect, it, vi } from 'vitest';
import { vibrar } from '../hapticos';
import {
  CLAVE_PREFERENCIAS,
  PREFERENCIAS_INICIALES,
  aplicarPreferencias,
  guardarPreferencias,
  leerPreferencias,
} from '../preferencias';

describe('Preferencias del dispositivo', () => {
  it('parte del tema claro de campo, movimiento automático y vibración', () => {
    expect(leerPreferencias()).toEqual(PREFERENCIAS_INICIALES);
    expect(PREFERENCIAS_INICIALES.tema).toBe('claro');
  });

  it('migra el conmutador de alto contraste anterior', () => {
    localStorage.setItem('colmenapp:contraste', 'alto');
    expect(leerPreferencias().tema).toBe('alto-contraste');
  });

  it('tolera datos guardados corruptos', () => {
    localStorage.setItem(CLAVE_PREFERENCIAS, '{no es json');
    expect(leerPreferencias()).toEqual(PREFERENCIAS_INICIALES);
    localStorage.setItem(CLAVE_PREFERENCIAS, JSON.stringify({ tema: 'violeta' }));
    expect(leerPreferencias().tema).toBe('claro');
  });

  it('aplica el tema y el movimiento en el documento', () => {
    guardarPreferencias({ tema: 'oscuro', movimiento: 'reducido', vibracion: true });
    expect(document.documentElement.dataset['tema']).toBe('oscuro');
    expect(document.documentElement.dataset['movimiento']).toBe('reducido');
    expect(leerPreferencias()).toEqual({ tema: 'oscuro', movimiento: 'reducido', vibracion: true });

    aplicarPreferencias({ tema: 'claro', movimiento: 'automatico', vibracion: true });
    expect(document.documentElement.dataset['tema']).toBeUndefined();
  });

  it('no vibra si el usuario lo apagó', () => {
    const vibrate = vi.fn(() => true);
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
    aplicarPreferencias({ ...PREFERENCIAS_INICIALES, vibracion: false });
    vibrar();
    expect(vibrate).not.toHaveBeenCalled();
    aplicarPreferencias({ ...PREFERENCIAS_INICIALES, vibracion: true });
    vibrar();
    expect(vibrate).toHaveBeenCalledTimes(1);
  });
});
