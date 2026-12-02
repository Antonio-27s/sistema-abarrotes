import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { parseInput } from '../../../shared/application/validation';
import { RequirePermissions } from '../../seguridad/decorators/require-permissions.decorator';
import { AccessTokenGuard } from '../../seguridad/guards/access-token.guard';
import { PermissionsGuard } from '../../seguridad/guards/permissions.guard';
import { ReportsService } from '../application/reports.service';
import { reportQuerySchema } from '../dto/reports.schemas';
@Controller('reports')
@UseGuards(AccessTokenGuard, PermissionsGuard)
export class ReportsController {
  constructor(private readonly service: ReportsService) {}
  @Get('dashboard') @RequirePermissions('REPORTES.VER') async dashboard(
    @Query() query: Record<string, unknown>,
  ) {
    return { data: await this.service.dashboard(parseInput(reportQuerySchema, query)) };
  }
}
