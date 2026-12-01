import { z } from 'zod';
import { ESTADOS_TAREA } from './catalogos.js';

/**
 * Programación de actividades (RF-10, RF-13).
 *
 * Responde a la pregunta del cliente «¿qué tocaba hacerle?». La tarea apunta a
 * una colmena concreta o a un apiario completo; al menos uno de los dos es
 * obligatorio, porque una actividad sin lugar no se puede ejecutar en campo.
 */

/** Fecha de calendario sin hora (AAAA-MM-DD): la tarea se planea por día. */
const esquemaFechaCalendario = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Indique la fecha con el formato día, mes y año');

export const esquemaCrearTarea = z
  .object({
    descripcion: z
      .string()
      .trim()
      .min(3, 'Describa la actividad en al menos 3 caracteres')
      .max(500, 'La descripción no puede superar 500 caracteres'),
    fechaObjetivo: esquemaFechaCalendario,
    apiarioId: z.string().uuid().optional(),
    colmenaId: z.string().uuid().optional(),
  })
  .refine((t) => t.apiarioId !== undefined || t.colmenaId !== undefined, {
    path: ['apiarioId'],
    message: 'Elija el apiario o la colmena donde se hará la actividad',
  });

export type CrearTarea = z.infer<typeof esquemaCrearTarea>;

export const esquemaCambiarEstadoTarea = z.object({
  estado: z.enum(ESTADOS_TAREA),
});

export type CambiarEstadoTarea = z.infer<typeof esquemaCambiarEstadoTarea>;

export const esquemaFiltroTareas = z.object({
  estado: z.enum(ESTADOS_TAREA).optional(),
  apiarioId: z.string().uuid().optional(),
  colmenaId: z.string().uuid().optional(),
});

export type FiltroTareas = z.infer<typeof esquemaFiltroTareas>;
