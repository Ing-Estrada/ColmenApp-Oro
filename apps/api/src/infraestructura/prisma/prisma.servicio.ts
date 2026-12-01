import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

/**
 * Cliente de Prisma con una salvaguarda adicional.
 *
 * La inmutabilidad de los registros de campo ya está garantizada por triggers
 * de PostgreSQL (migración 0002), que es donde debe estar. Esta extensión
 * añade una barrera previa cuyo único propósito es dar un mensaje de error
 * útil al desarrollador: un `update` bloqueado por el trigger produce un error
 * de PostgreSQL difícil de interpretar; bloqueado aquí, dice qué hacer en su
 * lugar.
 *
 * No es la garantía. Es la explicación.
 */
@Injectable()
export class PrismaServicio extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly registro = new Logger(PrismaServicio.name);

  private static readonly MODELOS_INMUTABLES = new Set([
    'RegistroCampo',
    'Visita',
    'Enmienda',
    'BitacoraAuditoria',
  ]);

  private static readonly OPERACIONES_PROHIBIDAS = new Set([
    'update',
    'updateMany',
    'delete',
    'deleteMany',
    'upsert',
  ]);

  constructor() {
    super({
      log: [
        { emit: 'event', level: 'warn' },
        { emit: 'event', level: 'error' },
      ],
    });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
    this.registro.log('Conexión a PostgreSQL establecida');
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }

  /**
   * Devuelve un cliente extendido que rechaza las operaciones de mutación
   * sobre los modelos inmutables.
   *
   * `ubicacionVerosimil` es la única columna recalculable de `RegistroCampo`,
   * y se actualiza con SQL directo (`$executeRaw`) precisamente para que no
   * pase por esta barrera: así la excepción queda explícita en el único lugar
   * que la necesita, en lugar de abrir un hueco en la regla general.
   */
  conGuardaDeInmutabilidad() {
    return this.$extends({
      query: {
        $allModels: {
          async $allOperations({ model, operation, args, query }) {
            if (
              PrismaServicio.MODELOS_INMUTABLES.has(model ?? '') &&
              PrismaServicio.OPERACIONES_PROHIBIDAS.has(operation)
            ) {
              throw new Error(
                `Operación "${operation}" no permitida sobre ${model}: los registros ` +
                  'de campo son inmutables. Para corregir un dato, cree una enmienda ' +
                  '(modelo Enmienda). Ver docs/adr/ADR-0003-registros-inmutables.md',
              );
            }
            return query(args);
          },
        },
      },
    });
  }
}
