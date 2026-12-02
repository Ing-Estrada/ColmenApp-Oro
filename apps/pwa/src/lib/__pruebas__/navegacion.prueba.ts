import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  anotarDireccion,
  claseDeEntrada,
  desplazamientoGuardado,
  direccionEntre,
  guardarDesplazamiento,
  profundidad,
  tomarDireccion,
} from '../navegacion';

describe('Jerarquía Apiarios › Apiario › Colmena › Registro', () => {
  it('asigna un nivel a cada ruta', () => {
    expect(profundidad('/')).toBe(0);
    expect(profundidad('/tareas')).toBe(0);
    expect(profundidad('/apiario?id=1')).toBe(1);
    expect(profundidad('/colmena?id=1')).toBe(2);
    expect(profundidad('/registro/diagnostico?colmena=1&paso=3')).toBe(3);
  });

  it('avanzar es hacia adelante; volver, hacia atrás; entre secciones, lateral', () => {
    expect(direccionEntre('/apiario?id=1', '/colmena?id=2')).toBe('adelante');
    expect(direccionEntre('/registro/cosecha?colmena=2', '/colmena?id=2')).toBe('atras');
    expect(direccionEntre('/tareas', '/cuenta')).toBe('lateral');
  });
});

describe('Dirección de la transición', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('se consume una vez: la siguiente navegación vuelve a «lateral»', () => {
    vi.useFakeTimers();
    anotarDireccion('atras');
    // Dos lecturas del mismo montaje ven lo mismo (React estricto monta dos veces).
    expect(tomarDireccion()).toBe('atras');
    expect(tomarDireccion()).toBe('atras');
    vi.runAllTimers();
    expect(tomarDireccion()).toBe('lateral');
  });

  it('no anima con movimiento reducido', () => {
    document.documentElement.dataset['movimiento'] = 'reducido';
    expect(claseDeEntrada('adelante')).toBe('');
    document.documentElement.dataset['movimiento'] = 'completo';
    expect(claseDeEntrada('adelante')).toBe('entra-adelante');
    expect(claseDeEntrada('atras')).toBe('entra-atras');
  });
});

describe('Restauración del desplazamiento', () => {
  it('cada pantalla recuerda su posición al volver', () => {
    history.replaceState(null, '', '/apiario?id=7');
    window.scrollTo(0, 640);
    Object.defineProperty(window, 'scrollY', { value: 640, configurable: true });
    guardarDesplazamiento();
    history.replaceState(null, '', '/colmena?id=1');
    expect(desplazamientoGuardado()).toBe(0);
    history.replaceState(null, '', '/apiario?id=7');
    expect(desplazamientoGuardado()).toBe(640);
  });
});
