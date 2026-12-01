import {
  Body,
  Controller,
  DefaultValuePipe,
  Get,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import {
  type AsientoAuditoriaVista,
  type CambiarEstadoTarea,
  type CrearTarea,
  type FiltroTareas,
  type Pagina,
  type TareaVista,
  type UsuarioSesion,
  esquemaCambiarEstadoTarea,
  esquemaCrearTarea,
  esquemaFiltroTareas,
} from '@colmenapp/shared';
import { AuditoriaConsulta } from '../../aplicacion/auditoria/auditoria.consulta';
import { TareasServicio } from '../../aplicacion/tareas/tareas.servicio';
import { ZodValidacionPipe } from '../../comun/zod-validacion.pipe';
import { RequierePermiso } from '../decoradores/requiere-permiso.decorador';
import { UsuarioActual } from '../decoradores/usuario-actual.decorador';
import { contextoDe } from '../peticion';

/** Programación de actividades (RF-10, RF-13). */
@ApiTags('Actividades')
@ApiBearerAuth()
@Controller('tareas')
export class TareasControlador {
  constructor(private readonly tareas: TareasServicio) {}

  @Get()
  @RequierePermiso('tarea:consultar')
  listar(
    @Query(new ZodValidacionPipe(esquemaFiltroTareas)) filtro: FiltroTareas,
  ): Promise<TareaVista[]> {
    return this.tareas.listar(filtro);
  }

  @Post()
  @RequierePermiso('tarea:programar')
  crear(
    @Body(new ZodValidacionPipe(esquemaCrearTarea)) datos: CrearTarea,
    @UsuarioActual() usuario: UsuarioSesion,
    @Req() peticion: Request,
  ): Promise<TareaVista> {
    return this.tareas.crear(datos, usuario, contextoDe(peticion));
  }

  @Patch(':id/estado')
  @RequierePermiso('tarea:programar')
  cambiarEstado(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidacionPipe(esquemaCambiarEstadoTarea)) datos: CambiarEstadoTarea,
    @UsuarioActual() usuario: UsuarioSesion,
    @Req() peticion: Request,
  ): Promise<TareaVista> {
    return this.tareas.cambiarEstado(id, datos, usuario, contextoDe(peticion));
  }
}

/** Bitácora de auditoría (RF-16). Solo el administrador. */
@ApiTags('Auditoría')
@ApiBearerAuth()
@Controller('auditoria')
export class AuditoriaControlador {
  constructor(private readonly auditoria: AuditoriaConsulta) {}

  @Get()
  @RequierePermiso('auditoria:consultar')
  listar(
    @Query('pagina', new DefaultValuePipe(1), ParseIntPipe) pagina: number,
  ): Promise<Pagina<AsientoAuditoriaVista>> {
    return this.auditoria.listar(Math.max(1, pagina), 50);
  }
}
