import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { cargarConfiguracion } from './configuracion/configuracion';

async function arrancar(): Promise<void> {
  const config = cargarConfiguracion();
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true });

  app.useLogger(app.get(Logger));

  // Un lote de sincronización puede traer varias jornadas acumuladas sin
  // señal, con notas dictadas: el límite de 100 kB de Express se queda corto.
  app.useBodyParser('json', { limit: '2mb' });

  // Encabezados de seguridad. La política de contenido se endurece en
  // producción; en desarrollo se relaja para no romper las herramientas.
  // Con `exactOptionalPropertyTypes` activo, pasar `undefined` no equivale a
  // omitir la propiedad: las opciones se arman según el entorno.
  app.use(
    config.esProduccion
      ? helmet({ hsts: { maxAge: 31_536_000, includeSubDomains: true } })
      : helmet({ contentSecurityPolicy: false, hsts: false }),
  );

  // CORS con lista explícita de orígenes. Sin comodines en producción:
  // la PWA se sirve desde un dominio conocido y no hay clientes de terceros.
  app.enableCors({
    origin: config.corsOrigenesPermitidos,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    // Sin esto el navegador oculta el nombre del archivo XLSX a la PWA.
    exposedHeaders: ['Content-Disposition'],
  });

  // `/health` queda fuera del prefijo: es la ruta que consulta el
  // healthcheck del contenedor en docker-compose.yml.
  app.setGlobalPrefix(config.prefijoGlobal, { exclude: ['health'] });
  // Sin `ValidationPipe` global: depende de class-validator, descartado en
  // ADR-0005. Cada ruta valida su cuerpo con `ZodValidacionPipe` y el esquema
  // de `packages/shared`.
  app.enableShutdownHooks();

  // La documentación interactiva queda fuera de producción: expone la
  // superficie completa de la API sin aportar nada al usuario final.
  if (!config.esProduccion) {
    const documento = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('ColmenApp Oro — API')
        .setDescription(
          'Trazabilidad de colmenas para la Asociación de Apicultores Botón de Oro. ' +
            'Los registros de campo son inmutables: no existen operaciones de ' +
            'modificación ni de borrado sobre ellos.',
        )
        .setVersion('1.0')
        .addBearerAuth()
        .build(),
    );
    SwaggerModule.setup('docs', app, documento);
  }

  await app.listen(config.puerto);
}

void arrancar();
