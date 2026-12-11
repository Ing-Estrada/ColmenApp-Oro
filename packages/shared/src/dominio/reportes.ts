import { z } from 'zod';
import { PRODUCTOS_COSECHA } from './catalogos.js';

/**
 * RF-12 · Colmenas más productoras por producto.
 *
 * Insumo para seleccionar castas destinadas a cría de abejas reina, una
 * aspiración que el cliente mencionó para el futuro. La clasificación usa los
 * valores vigentes: una cosecha corregida de miel a polen cuenta como polen.
 */
export const esquemaFiltroProductividad = z.object({
  producto: z.enum(PRODUCTOS_COSECHA).default('MIEL'),
  desde: z.string().datetime({ offset: true }).optional(),
  hasta: z.string().datetime({ offset: true }).optional(),
  apiarioId: z.string().uuid().optional(),
  limite: z.coerce.number().int().min(1).max(200).default(50),
});

export type FiltroProductividad = z.infer<typeof esquemaFiltroProductividad>;

/** Objetivo 1 del cliente · necesidades por apiario, de uno o de todos. */
export const esquemaFiltroNecesidades = z.object({
  apiarioId: z.string().uuid().optional(),
});

export type FiltroNecesidades = z.infer<typeof esquemaFiltroNecesidades>;
