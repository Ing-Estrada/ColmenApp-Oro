import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Verificación automática del sistema de tokens (docs/14, sección 1):
 *
 * - Contraste de cada tema según WCAG 2.1: texto ≥ 7:1 (meta de campo, por
 *   encima del AA; criterio 1.4.6) y componentes ≥ 3:1 (criterio 1.4.11).
 * - Solo se animan `transform` y `opacity`: no provocan recálculo de diseño.
 * - Fuera de los bloques de tokens no hay colores, tamaños de letra, pesos,
 *   espaciados, radios ni duraciones literales.
 */

const css = readFileSync(path.resolve(__dirname, '../globals.css'), 'utf8');

/** Bloques de declaración de tokens: `:root { … }` y `:root[data-tema='…'] { … }`. */
function bloque(selector: string): string {
  const inicio = css.indexOf(`${selector} {`);
  if (inicio < 0) throw new Error(`No se encontró ${selector}`);
  return css.slice(inicio, css.indexOf('\n}', inicio));
}

function tokens(texto: string): Map<string, string> {
  return new Map(
    [...texto.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)].map((m) => [
      m[1] ?? '',
      (m[2] ?? '').trim(),
    ]),
  );
}

const base = tokens(bloque(':root'));
const temas: Record<string, Map<string, string>> = {
  claro: base,
  'alto-contraste': new Map([...base, ...tokens(bloque(":root[data-tema='alto-contraste']"))]),
  oscuro: new Map([...base, ...tokens(bloque(":root[data-tema='oscuro']"))]),
};

function luminancia(hex: string): number {
  const limpio = hex.replace('#', '');
  const completo = limpio.length === 3 ? [...limpio].map((c) => c + c).join('') : limpio;
  const [r, g, b] = [0, 2, 4].map((i) => {
    const canal = parseInt(completo.slice(i, i + 2), 16) / 255;
    return canal <= 0.03928 ? canal / 12.92 : ((canal + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contraste(a: string, b: string): number {
  const [l1, l2] = [luminancia(a), luminancia(b)].sort((x, y) => y - x) as [number, number];
  return (l1 + 0.05) / (l2 + 0.05);
}

/** Pares texto/fondo que aparecen en la interfaz, con su mínimo. */
const TEXTO = ['texto', 'texto-suave', 'acento', 'exito', 'advertencia', 'error', 'pendiente'];
const FONDOS = ['fondo', 'superficie', 'superficie-suave'];
const PARES_FIJOS: [string, string][] = [
  ['sobre-primario', 'primario'],
  ['sobre-encabezado', 'encabezado'],
  ['seleccion-texto', 'seleccion-fondo'],
  ['texto', 'superficie-realce'],
];

describe('Contraste de los temas (WCAG 2.1)', () => {
  for (const [nombre, t] of Object.entries(temas)) {
    const color = (clave: string) => {
      const valor = t.get(`--color-${clave}`);
      if (!valor?.startsWith('#'))
        throw new Error(`${nombre}: --color-${clave} no es un color hexadecimal`);
      return valor;
    };

    it(`${nombre}: todo texto alcanza 7:1 sobre fondo y superficies`, () => {
      for (const texto of TEXTO) {
        for (const fondo of FONDOS) {
          const r = contraste(color(texto), color(fondo));
          expect(r, `${texto} sobre ${fondo}: ${r.toFixed(2)}:1`).toBeGreaterThanOrEqual(7);
        }
      }
      for (const [texto, fondo] of PARES_FIJOS) {
        const r = contraste(color(texto), color(fondo));
        expect(r, `${texto} sobre ${fondo}: ${r.toFixed(2)}:1`).toBeGreaterThanOrEqual(7);
      }
    });

    it(`${nombre}: los bordes de los controles alcanzan 3:1 (componentes)`, () => {
      for (const fondo of FONDOS) {
        expect(contraste(color('borde'), color(fondo))).toBeGreaterThanOrEqual(3);
      }
      expect(contraste(color('seleccion-borde'), color('superficie'))).toBeGreaterThanOrEqual(3);
    });
  }
});

/** La hoja sin los bloques de tokens, que es donde no puede haber literales. */
const reglas = css.replace(
  /:root(\[data-[a-z]+='[a-z-]+'\])?(:not\(\[data-movimiento\]\))?\s*\{[^}]*\}/g,
  '',
);

function declaraciones(propiedad: RegExp): string[] {
  return [
    ...reglas.matchAll(new RegExp(`(?:^|[;{\\s])(${propiedad.source}):\\s*([^;{}]+);`, 'gm')),
  ].map((m) => `${m[1] ?? ''}: ${(m[2] ?? '').trim()}`);
}

describe('Sin valores fuera de los tokens', () => {
  it('colores', () => {
    const literales = reglas.match(/#[0-9a-fA-F]{3,8}\b|rgba?\(/g) ?? [];
    expect(literales).toEqual([]);
  });

  it('tamaños de letra y pesos', () => {
    for (const d of declaraciones(/font-size/))
      expect(d).toMatch(/var\(--texto-[a-z0-9-]+\)|inherit/);
    for (const d of declaraciones(/font-weight/)) expect(d).toMatch(/var\(--peso-[a-z]+\)/);
  });

  it('espaciado y radios', () => {
    const permitido =
      /^(?:var\(--[a-z0-9-]+(?:,[^)]*)?\)|calc\(.*var\(--.*\)|0|auto|-1px|env\([^)]*\)|\s)+$/;
    for (const d of declaraciones(/padding|margin|gap|padding-[a-z]+|margin-[a-z]+/)) {
      const valor = d.slice(d.indexOf(':') + 1).trim();
      expect(valor, d).toMatch(permitido);
    }
    for (const d of declaraciones(/border-radius/)) {
      expect(d).toMatch(/var\(--radio-[a-z]+\)|50%/);
    }
  });

  it('duraciones y curvas', () => {
    for (const d of declaraciones(/transition|animation|transition-duration/)) {
      const valor = d.slice(d.indexOf(':') + 1).trim();
      // 0ms: la respuesta al toque es inmediata. linear: solo el progreso indeterminado.
      if (valor === '0ms' || valor === 'none') continue;
      expect(valor, d).toMatch(/var\(--dur-[a-z]+\)/);
      expect(valor, d).not.toMatch(/\d+m?s\b/);
      if (/linear/.test(valor)) expect(valor, d).toMatch(/infinite/);
    }
  });
});

describe('Animación solo de transform y opacity', () => {
  it('ningún @keyframes anima propiedades de diseño', () => {
    const fotogramas = [...css.matchAll(/@keyframes\s+([a-z-]+)\s*\{([\s\S]*?)\n\}/g)];
    expect(fotogramas.length).toBeGreaterThan(5);
    for (const [, nombre, cuerpo] of fotogramas) {
      const propiedades = [...(cuerpo ?? '').matchAll(/([a-z-]+)\s*:/g)].map((m) => m[1]);
      for (const p of propiedades)
        expect(['transform', 'opacity'], `@keyframes ${String(nombre)}`).toContain(p);
    }
  });

  it('las transiciones solo cambian transform', () => {
    for (const d of declaraciones(/transition/)) {
      expect(d, d).toMatch(/transition: transform /);
    }
  });

  it('el movimiento reducido anula las duraciones', () => {
    const reducido = tokens(bloque(":root[data-movimiento='reducido']"));
    for (const clave of [
      '--dur-micro',
      '--dur-corta',
      '--dur-pantalla',
      '--dur-larga',
      '--dur-maxima',
    ]) {
      expect(reducido.get(clave)).toBe('1ms');
    }
    expect(reducido.get('--desplazamiento-transicion')).toBe('0px');
  });
});

describe('Objetivos táctiles', () => {
  it('nunca por debajo de 56 y 64 px aunque se reduzca la letra', () => {
    expect(base.get('--toque-min')).toBe('max(56px, 3.5rem)');
    expect(base.get('--toque-primario')).toBe('max(64px, 4rem)');
    expect(base.get('--separacion-opcion')).toBe('max(12px, 0.75rem)');
  });
});
