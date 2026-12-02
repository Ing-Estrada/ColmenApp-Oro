import path from 'node:path';
import { defineConfig } from 'vitest/config';

/**
 * Pruebas unitarias de la PWA: lógica en `src/lib` y componentes en
 * `src/componentes`, sobre happy-dom (un DOM ligero, sin navegador). Los
 * flujos completos, incluido el modo avión, están en `pruebas-e2e/`.
 */
export default defineConfig({
  esbuild: { jsx: 'automatic' },
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  test: {
    include: ['src/**/*.prueba.{ts,tsx}'],
    environment: 'happy-dom',
    setupFiles: ['./src/pruebas-preparacion.ts'],
  },
});
