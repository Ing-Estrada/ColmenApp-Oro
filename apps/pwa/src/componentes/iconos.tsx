import type { SVGProps } from 'react';

/**
 * Iconos de trazo, heredan el color del texto. Son decorativos: el texto que
 * los acompaña lleva el significado, de modo que se ocultan a los lectores de
 * pantalla.
 */
type PropsIcono = SVGProps<SVGSVGElement> & { tamano?: number };

function Base({ tamano = 24, children, ...resto }: PropsIcono) {
  return (
    <svg
      width={tamano}
      height={tamano}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...resto}
    >
      {children}
    </svg>
  );
}

/** Marca: celda hexagonal de panal en dorado con contorno tierra. */
export function MarcaHex({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className ?? 'marca-hex'} aria-hidden="true">
      <path
        d="M24 3 42 13.5v21L24 45 6 34.5v-21z"
        fill="#FFD700"
        stroke="#FFFDF5"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path d="M24 14.5 32.5 19.5v9L24 33.5 15.5 28.5v-9z" fill="#5C4118" />
    </svg>
  );
}

export const IconoAtras = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M15 18 9 12l6-6" />
  </Base>
);

export const IconoFlecha = (p: PropsIcono) => (
  <Base {...p}>
    <path d="m9 18 6-6-6-6" />
  </Base>
);

export const IconoCheck = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M20 6 9 17l-5-5" />
  </Base>
);

/** Punto relleno: «guardado en el dispositivo». */
export const IconoPunto = (p: PropsIcono) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="6" fill="currentColor" />
  </Base>
);

/** Triángulo: «requiere revisión». */
export const IconoTriangulo = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
    <path d="M12 9v4M12 17h.01" />
  </Base>
);

export const IconoInfo = (p: PropsIcono) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 16v-4M12 8h.01" />
  </Base>
);

export const IconoNube = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M17.5 19H9a7 7 0 1 1 6.7-9h1.8a4.5 4.5 0 1 1 0 9z" />
  </Base>
);

export const IconoSinRed = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M2 2l20 20M8.5 16.5a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 4.2-2.6M19 12.9a10 10 0 0 0-2.3-1.6M2 8.8a15 15 0 0 1 4.2-2.7M22 8.8A15 15 0 0 0 10.7 5M12 20h.01" />
  </Base>
);

export const IconoSincronizar = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M21 12a9 9 0 0 1-15.5 6.2L3 16M3 12a9 9 0 0 1 15.5-6.2L21 8" />
    <path d="M21 3v5h-5M3 21v-5h5" />
  </Base>
);

export const IconoSol = (p: PropsIcono) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </Base>
);

export const IconoSalir = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
  </Base>
);

export const IconoMicrofono = (p: PropsIcono) => (
  <Base {...p}>
    <rect x="9" y="2" width="6" height="12" rx="3" />
    <path d="M19 10v1a7 7 0 0 1-14 0v-1M12 18v4M8 22h8" />
  </Base>
);

export const IconoUbicacion = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z" />
    <circle cx="12" cy="10" r="3" />
  </Base>
);

export const IconoLista = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01" />
  </Base>
);

export const IconoLupa = (p: PropsIcono) => (
  <Base {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="m21 21-4.3-4.3" />
  </Base>
);

export const IconoTarro = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M7 3h10M6 7h12l-1 13a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1z" />
    <path d="M9 3v4M15 3v4" />
  </Base>
);

export const IconoGotero = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M12 2.7S6 9.3 6 14a6 6 0 0 0 12 0c0-4.7-6-11.3-6-11.3z" />
  </Base>
);

export const IconoPortapapeles = (p: PropsIcono) => (
  <Base {...p}>
    <rect x="5" y="4" width="14" height="18" rx="2" />
    <path d="M9 2h6v4H9zM9 12l2 2 4-4" />
  </Base>
);

export const IconoDescarga = (p: PropsIcono) => (
  <Base {...p}>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
  </Base>
);

export const IconoCargando = (p: PropsIcono) => (
  <Base {...p} className="girando">
    <path d="M21 12a9 9 0 1 1-6.2-8.6" />
  </Base>
);
