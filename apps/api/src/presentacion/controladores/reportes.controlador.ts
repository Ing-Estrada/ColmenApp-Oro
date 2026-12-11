import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  type FiltroNecesidades,
  type FiltroProductividad,
  type ReporteNecesidadesVista,
  type ReporteProductividadVista,
  esquemaFiltroNecesidades,
  esquemaFiltroProductividad,
} from '@colmenapp/shared';
import { NecesidadesConsulta } from '../../aplicacion/reportes/necesidades.consulta';
import { ProductividadConsulta } from '../../aplicacion/reportes/productividad.consulta';
import { ZodValidacionPipe } from '../../comun/zod-validacion.pipe';
import { RequierePermiso } from '../decoradores/requiere-permiso.decorador';

/** Reportes del administrador. */
@ApiTags('Reportes')
@ApiBearerAuth()
@Controller('reportes')
export class ReportesControlador {
  constructor(
    private readonly productividad: ProductividadConsulta,
    private readonly necesidades: NecesidadesConsulta,
  ) {}

  /** RF-12 · Colmenas más productoras por producto. */
  @Get('productividad')
  @RequierePermiso('reporte:generar')
  calcular(
    @Query(new ZodValidacionPipe(esquemaFiltroProductividad)) filtro: FiltroProductividad,
  ): Promise<ReporteProductividadVista> {
    return this.productividad.calcular(filtro);
  }

  /** Objetivo 1 del cliente · qué necesita cada apiario para la próxima visita. */
  @Get('necesidades')
  @RequierePermiso('reporte:generar')
  calcularNecesidades(
    @Query(new ZodValidacionPipe(esquemaFiltroNecesidades)) filtro: FiltroNecesidades,
  ): Promise<ReporteNecesidadesVista> {
    return this.necesidades.calcular(filtro.apiarioId);
  }
}
