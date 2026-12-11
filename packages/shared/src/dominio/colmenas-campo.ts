import { z } from 'zod';
import { esquemaCodigoColmena } from './administracion.js';
import { esquemaCoordenadas } from './geolocalizacion.js';
import { esquemaIdCliente } from './registros.js';

/**
 * RF-01 · Colmena marcada en la visita inicial.
 *
 * La tabla 6 del formulario (fila 1) pide que, en la primera visita a un
 * apiario, el registrador anote «Nombre_Colmena» y «Ubicación», porque «en esa
 * primera visita se marcarán las colmenas». Por eso el registrador puede dar
 * de alta una colmena desde el teléfono, también sin señal.
 *
 * `idCliente` será el id de la colmena en el servidor: así los registros
 * hechos sobre ella antes de sincronizar ya la referencian con su id
 * definitivo, y reenviar la misma alta no crea dos colmenas.
 *
 * El registrador solo crea; cambiar el estado, mover o renombrar una colmena
 * sigue siendo tarea del administrador (`colmena:administrar`).
 */
export const esquemaColmenaCampo = z.object({
  idCliente: esquemaIdCliente,
  apiarioId: z.string().uuid('Elija el apiario'),
  codigo: esquemaCodigoColmena,
  coordenadas: esquemaCoordenadas.optional(),
  notas: z.string().trim().max(500, 'La nota no puede superar 500 caracteres').optional(),
  capturadoEn: z.string().datetime({ offset: true }),
});

export type ColmenaCampo = z.infer<typeof esquemaColmenaCampo>;

/** Texto que queda en `origen` para distinguir las colmenas marcadas en campo. */
export const ORIGEN_COLMENA_CAMPO = 'Marcada en campo en la visita inicial';
