import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { PrismaServicio } from '../../infraestructura/prisma/prisma.servicio';
import { Publica } from '../decoradores/publica.decorador';

/**
 * Verificación de salud para el healthcheck de `docker-compose.yml`.
 * Se sirve en `/health`, fuera del prefijo de la API.
 */
@ApiTags('Operación')
@Controller('health')
export class SaludControlador {
  constructor(private readonly prisma: PrismaServicio) {}

  @Get()
  @Publica()
  @SkipThrottle()
  async verificar(): Promise<{ estado: 'ok' }> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { estado: 'ok' };
    } catch {
      throw new ServiceUnavailableException('La base de datos no responde.');
    }
  }
}
