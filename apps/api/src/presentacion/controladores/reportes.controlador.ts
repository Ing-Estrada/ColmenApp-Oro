import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  type FiltroProductividad,
  type ReporteProductividadVista,
  esquemaFiltroProductividad,
} from '@colmenapp/shared';
import { ProductividadConsulta } from '../../aplicacion/reportes/productividad.consulta';
import { ZodValidacionPipe } from '../../comun/zod-validacion.pipe';
import { RequierePermiso } from '../decoradores/requiere-permiso.decorador';

/** Reportes del administrador. */
@ApiTags('Reportes')
@ApiBearerAuth()
@Controller('reportes')
export class ReportesControlador {
  constructor(private readonly productividad: ProductividadConsulta) {}

  /** RF-12 · Colmenas más productoras por producto. */
  @Get('productividad')
  @RequierePermiso('reporte:generar')
  calcular(
    @Query(new ZodValidacionPipe(esquemaFiltroProductividad)) filtro: FiltroProductividad,
  ): Promise<ReporteProductividadVista> {
    return this.productividad.calcular(filtro);
  }
}
