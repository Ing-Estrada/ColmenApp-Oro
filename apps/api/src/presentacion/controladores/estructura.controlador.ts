import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  StreamableFile,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import {
  type ActualizarApiario,
  type ActualizarColmena,
  type ApiarioAdminVista,
  type ColmenaAdminVista,
  type CrearApiario,
  type CrearColmena,
  type ImportarColmenas,
  type ResultadoImportacionVista,
  type UsuarioSesion,
  esquemaActualizarApiario,
  esquemaActualizarColmena,
  esquemaCrearApiario,
  esquemaCrearColmena,
  esquemaFiltroColmenas,
  esquemaImportarColmenas,
} from '@colmenapp/shared';
import { EstructuraServicio } from '../../aplicacion/estructura/estructura.servicio';
import { ImportacionColmenasServicio } from '../../aplicacion/estructura/importacion-colmenas.servicio';
import { ZodValidacionPipe } from '../../comun/zod-validacion.pipe';
import { generarPlantillaColmenas } from '../../infraestructura/importacion/hoja-colmenas';
import { RequierePermiso } from '../decoradores/requiere-permiso.decorador';
import { UsuarioActual } from '../decoradores/usuario-actual.decorador';
import { contextoDe } from '../peticion';

/** Apiarios (RF-14). Sin DELETE: un apiario se desactiva. */
@ApiTags('Administración')
@ApiBearerAuth()
@Controller('apiarios')
export class ApiariosControlador {
  constructor(private readonly estructura: EstructuraServicio) {}

  @Get()
  @RequierePermiso('apiario:administrar')
  listar(): Promise<ApiarioAdminVista[]> {
    return this.estructura.listarApiarios();
  }

  @Post()
  @RequierePermiso('apiario:administrar')
  crear(
    @Body(new ZodValidacionPipe(esquemaCrearApiario)) datos: CrearApiario,
    @UsuarioActual() usuario: UsuarioSesion,
    @Req() peticion: Request,
  ): Promise<ApiarioAdminVista> {
    return this.estructura.crearApiario(datos, usuario, contextoDe(peticion));
  }

  @Patch(':id')
  @RequierePermiso('apiario:administrar')
  actualizar(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidacionPipe(esquemaActualizarApiario)) datos: ActualizarApiario,
    @UsuarioActual() usuario: UsuarioSesion,
    @Req() peticion: Request,
  ): Promise<ApiarioAdminVista> {
    return this.estructura.actualizarApiario(id, datos, usuario, contextoDe(peticion));
  }
}

/** Colmenas (RF-14), incluida la carga inicial desde Excel. Sin DELETE. */
@ApiTags('Administración')
@ApiBearerAuth()
@Controller('colmenas')
export class ColmenasControlador {
  constructor(
    private readonly estructura: EstructuraServicio,
    private readonly importacion: ImportacionColmenasServicio,
  ) {}

  @Get()
  @RequierePermiso('colmena:administrar')
  listar(
    @Query(new ZodValidacionPipe(esquemaFiltroColmenas)) filtro: { apiarioId?: string | undefined },
  ): Promise<ColmenaAdminVista[]> {
    return this.estructura.listarColmenas(filtro.apiarioId);
  }

  @Get('plantilla')
  @RequierePermiso('colmena:administrar')
  async plantilla(): Promise<StreamableFile> {
    const archivo = await generarPlantillaColmenas();
    return new StreamableFile(archivo, {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      disposition: 'attachment; filename="colmenapp-plantilla-colmenas.xlsx"',
      length: archivo.length,
    });
  }

  @Post('importar')
  @RequierePermiso('colmena:administrar')
  importar(
    @Body(new ZodValidacionPipe(esquemaImportarColmenas)) datos: ImportarColmenas,
    @UsuarioActual() usuario: UsuarioSesion,
    @Req() peticion: Request,
  ): Promise<ResultadoImportacionVista> {
    return this.importacion.importar(datos, usuario, contextoDe(peticion));
  }

  @Post()
  @RequierePermiso('colmena:administrar')
  crear(
    @Body(new ZodValidacionPipe(esquemaCrearColmena)) datos: CrearColmena,
    @UsuarioActual() usuario: UsuarioSesion,
    @Req() peticion: Request,
  ): Promise<ColmenaAdminVista> {
    return this.estructura.crearColmena(datos, usuario, contextoDe(peticion));
  }

  @Patch(':id')
  @RequierePermiso('colmena:administrar')
  actualizar(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidacionPipe(esquemaActualizarColmena)) datos: ActualizarColmena,
    @UsuarioActual() usuario: UsuarioSesion,
    @Req() peticion: Request,
  ): Promise<ColmenaAdminVista> {
    return this.estructura.actualizarColmena(id, datos, usuario, contextoDe(peticion));
  }
}
