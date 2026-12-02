import '@fontsource-variable/inter';
import './globals.css';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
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
  themeColor: '#5C4118',
};

/**
 * Aplica el modo de alto contraste antes del primer pintado, para que al abrir
 * la aplicación al sol no aparezca un destello con la paleta normal.
 */
const SCRIPT_CONTRASTE = `try{if(localStorage.getItem('colmenapp:contraste')==='alto'){document.documentElement.dataset.contraste='alto'}}catch(e){}`;

export default function DisenoRaiz({ children }: { children: ReactNode }) {
  return (
    <html lang="es-CO" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_CONTRASTE }} />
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
