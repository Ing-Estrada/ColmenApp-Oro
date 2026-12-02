import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  StreamableFile,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import {
  type FiltroRegistros,
  type Pagina,
  type RegistroVista,
  type UsuarioSesion,
  esquemaFiltroRegistros,
} from '@colmenapp/shared';
import { RegistrosConsulta } from '../../aplicacion/registros/registros.consulta';
import { ZodValidacionPipe } from '../../comun/zod-validacion.pipe';
import { RequierePermiso } from '../decoradores/requiere-permiso.decorador';
import { UsuarioActual } from '../decoradores/usuario-actual.decorador';
import { contextoDe } from '../peticion';

/**
 * Consulta de registros de campo.
 *
 * Solo hay rutas de lectura. No existe PUT, PATCH ni DELETE sobre registros:
 * la corrección de un dato se hace con una enmienda (RF-07, ADR-0003).
 */
@ApiTags('Registros')
@ApiBearerAuth()
@Controller('registros')
export class RegistrosControlador {
  constructor(private readonly registros: RegistrosConsulta) {}

  @Get()
  @RequierePermiso('registro:leer')
  listar(
    @Query(new ZodValidacionPipe(esquemaFiltroRegistros)) filtro: FiltroRegistros,
  ): Promise<Pagina<RegistroVista>> {
    return this.registros.listar(filtro);
  }

  /** Un registro por el identificador que le asignó el dispositivo (para corregirlo, RF-07). */
  @Get('por-cliente/:idCliente')
  @RequierePermiso('registro:leer')
  obtenerPorIdCliente(
    @Param('idCliente', new ParseUUIDPipe()) idCliente: string,
  ): Promise<RegistroVista> {
    return this.registros.obtenerPorIdCliente(idCliente);
  }

  @Get('exportar')
  @RequierePermiso('reporte:exportar')
  async exportar(
    @Query(new ZodValidacionPipe(esquemaFiltroRegistros)) filtro: FiltroRegistros,
    @UsuarioActual() usuario: UsuarioSesion,
    @Req() peticion: Request,
  ): Promise<StreamableFile> {
    const { archivo, nombre } = await this.registros.exportar(
      filtro,
      usuario,
      contextoDe(peticion),
    );
    return new StreamableFile(archivo, {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      disposition: `attachment; filename="${nombre}"`,
      length: archivo.length,
    });
  }
}
