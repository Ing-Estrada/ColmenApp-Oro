import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
import { AuditoriaConsulta } from './aplicacion/auditoria/auditoria.consulta';
import { AutenticacionServicio } from './aplicacion/autenticacion/autenticacion.servicio';
import { CatalogoConsulta } from './aplicacion/catalogo/catalogo.consulta';
import { EstructuraServicio } from './aplicacion/estructura/estructura.servicio';
import { ImportacionColmenasServicio } from './aplicacion/estructura/importacion-colmenas.servicio';
import { RegistrosConsulta } from './aplicacion/registros/registros.consulta';
import { NecesidadesConsulta } from './aplicacion/reportes/necesidades.consulta';
import { ProductividadConsulta } from './aplicacion/reportes/productividad.consulta';
import { SincronizarLoteCasoUso } from './aplicacion/sincronizacion/sincronizar-lote.caso-uso';
import { TareasServicio } from './aplicacion/tareas/tareas.servicio';
import { UsuariosServicio } from './aplicacion/usuarios/usuarios.servicio';
import { CONFIGURACION, cargarConfiguracion } from './configuracion/configuracion';
import { AuditoriaServicio } from './infraestructura/auditoria/auditoria.servicio';
import { TokensServicio } from './infraestructura/autenticacion/tokens.servicio';
import { XlsxServicio } from './infraestructura/exportacion/xlsx.servicio';
import { PrismaServicio } from './infraestructura/prisma/prisma.servicio';
import {
  AuditoriaControlador,
  TareasControlador,
} from './presentacion/controladores/administracion.controlador';
import { AutenticacionControlador } from './presentacion/controladores/autenticacion.controlador';
import { CampoControlador } from './presentacion/controladores/campo.controlador';
import {
  ApiariosControlador,
  ColmenasControlador,
} from './presentacion/controladores/estructura.controlador';
import { RegistrosControlador } from './presentacion/controladores/registros.controlador';
import { ReportesControlador } from './presentacion/controladores/reportes.controlador';
import { SaludControlador } from './presentacion/controladores/salud.controlador';
import { UsuariosControlador } from './presentacion/controladores/usuarios.controlador';
import { AutenticacionGuarda } from './presentacion/guardas/autenticacion.guarda';
import { PermisosGuarda } from './presentacion/guardas/permisos.guarda';

const config = cargarConfiguracion();

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, cache: true }),

    // Los secretos y la vida de cada token se pasan en cada firma desde
    // TokensServicio; el módulo no fija valores por defecto que pudieran
    // aplicarse por descuido a un token del tipo equivocado.
    JwtModule.register({}),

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
  controllers: [
    AutenticacionControlador,
    CampoControlador,
    RegistrosControlador,
    TareasControlador,
    AuditoriaControlador,
    ApiariosControlador,
    ColmenasControlador,
    UsuariosControlador,
    ReportesControlador,
    SaludControlador,
  ],
  providers: [
    { provide: CONFIGURACION, useValue: config },
    PrismaServicio,
    AuditoriaServicio,
    XlsxServicio,
    TokensServicio,
    AutenticacionServicio,
    SincronizarLoteCasoUso,
    CatalogoConsulta,
    RegistrosConsulta,
    TareasServicio,
    AuditoriaConsulta,
    EstructuraServicio,
    ImportacionColmenasServicio,
    UsuariosServicio,
    ProductividadConsulta,
    NecesidadesConsulta,
    // El orden importa: límite de peticiones, luego identidad, luego permiso.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AutenticacionGuarda },
    { provide: APP_GUARD, useClass: PermisosGuarda },
  ],
})
export class AppModule {}
