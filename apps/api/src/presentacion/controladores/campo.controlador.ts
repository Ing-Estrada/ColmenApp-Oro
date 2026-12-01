import { Body, Controller, Get, HttpCode, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import {
  type CatalogoCampo,
  type LoteSincronizacion,
  type RespuestaSincronizacion,
  type UsuarioSesion,
  esquemaLoteSincronizacion,
} from '@colmenapp/shared';
import { CatalogoConsulta } from '../../aplicacion/catalogo/catalogo.consulta';
import { SincronizarLoteCasoUso } from '../../aplicacion/sincronizacion/sincronizar-lote.caso-uso';
import { ZodValidacionPipe } from '../../comun/zod-validacion.pipe';
import { RequierePermiso } from '../decoradores/requiere-permiso.decorador';
import { UsuarioActual } from '../decoradores/usuario-actual.decorador';
import { contextoDe } from '../peticion';

/** Rutas que usa el dispositivo de campo para operar sin conexión (RNF-02). */
@ApiTags('Campo')
@ApiBearerAuth()
@Controller()
export class CampoControlador {
  constructor(
    private readonly catalogo: CatalogoConsulta,
    private readonly sincronizarLote: SincronizarLoteCasoUso,
  ) {}

  @Get('catalogo')
  @RequierePermiso('registro:leer')
  obtenerCatalogo(): Promise<CatalogoCampo> {
    return this.catalogo.obtener();
  }

  @Post('sincronizacion/lote')
  @HttpCode(200)
  @RequierePermiso('registro:crear')
  sincronizar(
    @Body(new ZodValidacionPipe(esquemaLoteSincronizacion)) lote: LoteSincronizacion,
    @UsuarioActual() usuario: UsuarioSesion,
    @Req() peticion: Request,
  ): Promise<RespuestaSincronizacion> {
    return this.sincronizarLote.ejecutar(lote, { id: usuario.id, ...contextoDe(peticion) });
  }
}
