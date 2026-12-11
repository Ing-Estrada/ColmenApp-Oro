import { randomUUID } from 'node:crypto';
import { Prisma, PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  type ElementoLote,
  type LoteSincronizacion,
  ORIGEN_COLMENA_CAMPO,
} from '@colmenapp/shared';
import { AuditoriaServicio } from '../../infraestructura/auditoria/auditoria.servicio';
import type { PrismaServicio } from '../../infraestructura/prisma/prisma.servicio';
import { SincronizarLoteCasoUso } from './sincronizar-lote.caso-uso';

/**
 * Pruebas de integración del lote de sincronización contra PostgreSQL real
 * (las mismas migraciones, triggers y restricciones que en producción).
 *
 * Cada prueba corre dentro de una transacción que se revierte al final: los
 * registros de campo son inmutables y no se pueden borrar, así que esta es la
 * única forma de no dejar datos de prueba en la base. Se omiten si no hay
 * DATABASE_URL (en CI sí la hay: corren después de las migraciones).
 */

const URL_BD = process.env['DATABASE_URL'];
const REVERTIR = new Error('revertir-prueba');

type Tx = Prisma.TransactionClient;

interface Escenario {
  tx: Tx;
  caso: SincronizarLoteCasoUso;
  registrador: { id: string };
  otro: { id: string };
  apiarioId: string;
  colmenaId: string;
}

describe.skipIf(!URL_BD)(
  'Sincronización · integración con PostgreSQL (RF-01, RF-07, RNF-02)',
  () => {
    let prisma: PrismaClient;

    beforeAll(async () => {
      prisma = new PrismaClient();
      await prisma.$connect();
    });

    afterAll(async () => {
      await prisma.$disconnect();
    });

    /** Ejecuta la prueba en una transacción y la revierte siempre. */
    async function enTransaccion(prueba: (e: Escenario) => Promise<void>): Promise<void> {
      try {
        await prisma.$transaction(
          async (tx) => {
            const sufijo = randomUUID().slice(0, 8);
            const usuario = (rol: 'REGISTRADOR' | 'ADMINISTRADOR', nombre: string) =>
              tx.usuario.create({
                data: {
                  usuario: `${nombre}.${sufijo}`,
                  nombreCompleto: `Prueba ${nombre}`,
                  rol,
                  contrasenaHash: 'no-es-un-hash-real',
                },
                select: { id: true },
              });
            const registrador = await usuario('REGISTRADOR', 'registrador');
            const otro = await usuario('REGISTRADOR', 'otro');
            const apiario = await tx.apiario.create({
              data: { nombre: `Apiario prueba ${sufijo}` },
              select: { id: true },
            });
            const colmena = await tx.colmena.create({
              data: { codigo: `PR-${sufijo}`, apiarioId: apiario.id },
              select: { id: true },
            });
            const servicio = tx as unknown as PrismaServicio;
            await prueba({
              tx,
              caso: new SincronizarLoteCasoUso(servicio, new AuditoriaServicio(servicio)),
              registrador,
              otro,
              apiarioId: apiario.id,
              colmenaId: colmena.id,
            });
            throw REVERTIR;
          },
          { timeout: 30_000 },
        );
      } catch (error) {
        if (error !== REVERTIR) throw error;
      }
    }

    const lote = (...elementos: ElementoLote[]): LoteSincronizacion => ({
      dispositivoId: randomUUID(),
      enviadoEn: new Date().toISOString(),
      elementos,
    });

    const diagnostico = (colmenaId: string, fechaEvento = new Date()): ElementoLote => ({
      operacion: 'CREAR_REGISTRO',
      datos: {
        idCliente: randomUUID(),
        tipo: 'DIAGNOSTICO',
        colmenaId,
        fechaEvento: fechaEvento.toISOString(),
        capturadoEn: fechaEvento.toISOString(),
        estadoCamaraCria: 'BUENO',
        numeroCuadros: 9,
        postura: 'BUENA_POSTURA',
        reservasMiel: 'ESCASA',
        temperamento: 'NOBLE',
        faltantes: ['Cera estampada'],
        acompanante: 'Julián Pérez',
      },
    });

    it('RF-01 · crea la colmena marcada en campo y acepta en el mismo lote un registro sobre ella', async () => {
      await enTransaccion(async ({ tx, caso, registrador, apiarioId }) => {
        const idColmena = randomUUID();
        const codigo = `CAMPO-${idColmena.slice(0, 6)}`;
        const respuesta = await caso.ejecutar(
          lote(
            {
              operacion: 'CREAR_COLMENA',
              datos: {
                idCliente: idColmena,
                apiarioId,
                codigo,
                capturadoEn: new Date().toISOString(),
                coordenadas: { latitud: 2.1986, longitud: -75.9797, precisionMetros: 8 },
              },
            },
            diagnostico(idColmena),
          ),
          { id: registrador.id },
        );

        expect(respuesta.aceptados).toBe(2);
        const colmena = await tx.colmena.findUniqueOrThrow({ where: { id: idColmena } });
        expect(colmena.codigo).toBe(codigo);
        expect(colmena.origen).toBe(ORIGEN_COLMENA_CAMPO);
        expect(colmena.latitud?.toNumber()).toBeCloseTo(2.1986, 4);
      });
    });

    it('RF-01 · reenviar la misma alta no crea dos colmenas', async () => {
      await enTransaccion(async ({ tx, caso, registrador, apiarioId }) => {
        const alta: ElementoLote = {
          operacion: 'CREAR_COLMENA',
          datos: {
            idCliente: randomUUID(),
            apiarioId,
            codigo: `DUP-${randomUUID().slice(0, 6)}`,
            capturadoEn: new Date().toISOString(),
          },
        };
        await caso.ejecutar(lote(alta), { id: registrador.id });
        const segunda = await caso.ejecutar(lote(alta), { id: registrador.id });
        expect(segunda.duplicados).toBe(1);
        expect(await tx.colmena.count({ where: { apiarioId } })).toBe(2); // la del escenario + esta
      });
    });

    it('RF-01 · rechaza un código que ya tiene otra colmena, con un motivo claro', async () => {
      await enTransaccion(async ({ tx, caso, registrador, apiarioId, colmenaId }) => {
        const existente = await tx.colmena.findUniqueOrThrow({ where: { id: colmenaId } });
        const respuesta = await caso.ejecutar(
          lote({
            operacion: 'CREAR_COLMENA',
            datos: {
              idCliente: randomUUID(),
              apiarioId,
              codigo: existente.codigo,
              capturadoEn: new Date().toISOString(),
            },
          }),
          { id: registrador.id },
        );
        expect(respuesta.rechazados).toBe(1);
        expect(respuesta.resultados[0]?.mensaje).toContain(existente.codigo);
      });
    });

    it('RF-01 · rechaza la alta en un apiario desactivado', async () => {
      await enTransaccion(async ({ tx, caso, registrador, apiarioId }) => {
        await tx.apiario.update({ where: { id: apiarioId }, data: { activo: false } });
        const respuesta = await caso.ejecutar(
          lote({
            operacion: 'CREAR_COLMENA',
            datos: {
              idCliente: randomUUID(),
              apiarioId,
              codigo: `INA-${randomUUID().slice(0, 6)}`,
              capturadoEn: new Date().toISOString(),
            },
          }),
          { id: registrador.id },
        );
        expect(respuesta.rechazados).toBe(1);
      });
    });

    it('RNF-02 · reenviar un registro es idempotente y guarda al acompañante', async () => {
      await enTransaccion(async ({ tx, caso, registrador, colmenaId }) => {
        const registro = diagnostico(colmenaId);
        const primera = await caso.ejecutar(lote(registro), { id: registrador.id });
        const segunda = await caso.ejecutar(lote(registro), { id: registrador.id });
        expect(primera.aceptados).toBe(1);
        expect(segunda.duplicados).toBe(1);
        expect(segunda.resultados[0]?.registroId).toBe(primera.resultados[0]?.registroId);

        const guardado = await tx.registroCampo.findUniqueOrThrow({
          where: { idCliente: registro.datos.idCliente },
        });
        expect(guardado.acompanante).toBe('Julián Pérez');
      });
    });

    it('RF-07 · corrige el mismo día, pero no lo anotado en una visita previa', async () => {
      await enTransaccion(async ({ tx, caso, registrador, colmenaId }) => {
        const hoy = diagnostico(colmenaId);
        const haceTresDias = diagnostico(colmenaId, new Date(Date.now() - 3 * 86_400_000));
        await caso.ejecutar(lote(hoy, haceTresDias), { id: registrador.id });

        const corregir = (original: ElementoLote): ElementoLote => ({
          operacion: 'ENMENDAR_REGISTRO',
          datos: {
            idCliente: randomUUID(),
            idClienteOriginal: original.datos.idCliente,
            motivo: 'Conté mal los cuadros',
            capturadoEn: new Date().toISOString(),
            correcciones: { numeroCuadros: 10 },
          },
        });

        const respuesta = await caso.ejecutar(lote(corregir(hoy), corregir(haceTresDias)), {
          id: registrador.id,
        });
        expect(respuesta.resultados.map((r) => r.resultado)).toEqual(['ACEPTADO', 'RECHAZADO']);
        expect(respuesta.resultados[1]?.mensaje).toContain('visita previa');

        // El intento bloqueado queda en la bitácora para el administrador.
        const bloqueos = await tx.bitacoraAuditoria.count({
          where: { actorId: registrador.id, accion: 'INTENTO_MODIFICACION_BLOQUEADO' },
        });
        expect(bloqueos).toBe(1);
      });
    });

    it('RF-07 · nadie corrige el registro de otra persona', async () => {
      await enTransaccion(async ({ caso, registrador, otro, colmenaId }) => {
        const original = diagnostico(colmenaId);
        await caso.ejecutar(lote(original), { id: registrador.id });
        const respuesta = await caso.ejecutar(
          lote({
            operacion: 'ENMENDAR_REGISTRO',
            datos: {
              idCliente: randomUUID(),
              idClienteOriginal: original.datos.idCliente,
              motivo: 'Lo vi distinto',
              capturadoEn: new Date().toISOString(),
              correcciones: { numeroCuadros: 4 },
            },
          }),
          { id: otro.id },
        );
        expect(respuesta.rechazados).toBe(1);
      });
    });

    it('RNF-15 · la base de datos impide modificar un registro aunque se salte la API', async () => {
      await enTransaccion(async ({ tx, caso, registrador, colmenaId }) => {
        const original = diagnostico(colmenaId);
        await caso.ejecutar(lote(original), { id: registrador.id });
        // El trigger aborta la transacción; se prueba con un punto de guardado.
        await tx.$executeRawUnsafe('SAVEPOINT antes_de_modificar');
        await expect(
          tx.$executeRawUnsafe(
            `UPDATE registro_campo SET numero_cuadros = 1 WHERE id_cliente = '${original.datos.idCliente}'::uuid`,
          ),
        ).rejects.toThrow(/inmutable/);
        await tx.$executeRawUnsafe('ROLLBACK TO SAVEPOINT antes_de_modificar');
      });
    });
  },
);
