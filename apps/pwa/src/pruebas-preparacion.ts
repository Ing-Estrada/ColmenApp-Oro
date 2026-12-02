import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Cada prueba de componente empieza con el documento vacío.
afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  delete document.documentElement.dataset['tema'];
  delete document.documentElement.dataset['movimiento'];
});
