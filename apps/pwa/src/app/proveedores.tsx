'use client';

import type { ReactNode } from 'react';
import { ProveedorSesion } from '@/lib/sesion';

export function Proveedores({ children }: { children: ReactNode }) {
  return <ProveedorSesion>{children}</ProveedorSesion>;
}
