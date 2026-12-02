import '@fontsource-variable/inter';
import './globals.css';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { GUION_PREFERENCIAS } from '@/lib/preferencias';
import { Proveedores } from './proveedores';

export const metadata: Metadata = {
  title: 'ColmenApp Oro',
  description:
    'Registro y trazabilidad de colmenas de la Asociación de Apicultores Botón de Oro.',
  applicationName: 'ColmenApp Oro',
  manifest: '/manifest.webmanifest',
  icons: { apple: '/iconos/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: 'ColmenApp', statusBarStyle: 'black-translucent' },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // Contenido bajo las zonas del sistema; el pie respeta safe-area-inset-bottom.
  viewportFit: 'cover',
  themeColor: '#5C4118',
};


export default function DisenoRaiz({ children }: { children: ReactNode }) {
  return (
    <html lang="es-CO" suppressHydrationWarning>
      <head>
        {/* Tema y movimiento antes del primer pintado: al abrir la aplicación al
            sol no aparece un destello con otro tema (lib/preferencias.ts). */}
        <script dangerouslySetInnerHTML={{ __html: GUION_PREFERENCIAS }} />
      </head>
      <body>
        <a href="#contenido" className="saltar-contenido">
          Saltar al contenido
        </a>
        <Proveedores>
          <div className="app">{children}</div>
        </Proveedores>
      </body>
    </html>
  );
}
