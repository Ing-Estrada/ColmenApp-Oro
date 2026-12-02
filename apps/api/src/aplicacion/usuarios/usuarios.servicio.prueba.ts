import { describe, expect, it } from 'vitest';
import { esquemaContrasena } from '@colmenapp/shared';
import { contrasenaTemporal } from './usuarios.servicio';

/** RF-15 · Contraseña temporal del restablecimiento. */
describe('RF-15 · contraseña temporal', () => {
  it('cumple la política de contraseñas y se puede dictar', () => {
    const c = contrasenaTemporal();
    expect(esquemaContrasena.safeParse(c).success).toBe(true);
    expect(c).toMatch(/^[a-z2-9]{4}(-[a-z2-9]{4}){3}$/);
    // Sin caracteres que se confunden al dictarlos o leerlos: 0/O, 1/l/I.
    expect(c).not.toMatch(/[01lIoO]/);
  });

  it('no se repite', () => {
    const muestras = new Set(Array.from({ length: 500 }, contrasenaTemporal));
    expect(muestras.size).toBe(500);
  });
});
