import { Controller, Get, Module } from '@nestjs/common';
import { PrismaService } from '../../shared/infrastructure/database/prisma.service';

@Controller('health')
class HealthController {
  constructor(private readonly prisma: PrismaService) {}
  @Get()
  async check() {
    await this.prisma.$queryRaw`SELECT 1`;
    return { status: 'ok', database: 'up', timestamp: new Date().toISOString() };
  }
}

@Module({ controllers: [HealthController] })
export class HealthModule {}
