import { BadRequestException, Injectable, type PipeTransform } from '@nestjs/common';
import type { ZodType, ZodTypeDef } from 'zod';

/**
 * Valida el cuerpo de la petición contra un esquema de `packages/shared`.
 *
 * Es el mismo esquema que usa la PWA antes de escribir en IndexedDB, de modo
 * que no existe la clase de defecto en que el cliente acepta un dato que el
 * servidor rechaza. Ver ADR-0005.
 *
 * Los mensajes se devuelven en español y agrupados por campo, porque llegan a
 * la interfaz de campo tal como están.
 */
@Injectable()
export class ZodValidacionPipe<T> implements PipeTransform<unknown, T> {
  // La entrada se declara `unknown` para admitir esquemas cuya entrada difiere
  // de la salida, como los filtros con `z.coerce` y valores por defecto.
  constructor(private readonly esquema: ZodType<T, ZodTypeDef, unknown>) {}

  transform(valor: unknown): T {
    const resultado = this.esquema.safeParse(valor);

    if (!resultado.success) {
      const errores: Record<string, string[]> = {};
      for (const problema of resultado.error.issues) {
        const campo = problema.path.join('.') || '_general';
        (errores[campo] ??= []).push(problema.message);
      }
      throw new BadRequestException({
        mensaje: 'Los datos enviados no son válidos.',
        errores,
      });
    }

    return resultado.data;
  }
}
