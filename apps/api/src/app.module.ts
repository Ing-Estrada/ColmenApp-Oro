import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
import { cargarConfiguracion } from './configuracion/configuracion';
import { AuditoriaServicio } from './infraestructura/auditoria/auditoria.servicio';
import { XlsxServicio } from './infraestructura/exportacion/xlsx.servicio';
import { PrismaServicio } from './infraestructura/prisma/prisma.servicio';
import { SincronizarLoteCasoUso } from './aplicacion/sincronizacion/sincronizar-lote.caso-uso';
import { PermisosGuarda } from './presentacion/guardas/permisos.guarda';

const config = cargarConfiguracion();

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, cache: true }),

    ThrottlerModule.forRoot([
      { ttl: config.limite.ventanaSegundos * 1000, limit: config.limite.general },
    ]),

    LoggerModule.forRoot({
      pinoHttp: {
        level: config.nivelRegistro,
        // Los registros estructurados nunca deben arrastrar credenciales ni
        // tokens: un volcado de registros no puede convertirse en una brecha.
        redact: {
          paths: [
            'req.headers.authorization',
            'req.headers.cookie',
            'req.body.contrasena',
            'req.body.contrasenaActual',
            'req.body.contrasenaNueva',
            'res.headers["set-cookie"]',
          ],
          censor: '[omitido]',
        },
        // `pino-pretty` solo en desarrollo. Se omite la clave en lugar de
        // pasarla como undefined, por exactOptionalPropertyTypes.
        ...(config.esProduccion ? {} : { transport: { target: 'pino-pretty' } }),
      },
    }),
  ],
  providers: [
    PrismaServicio,
    AuditoriaServicio,
    XlsxServicio,
    SincronizarLoteCasoUso,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: PermisosGuarda },
  ],
})
export class AppModule {}
