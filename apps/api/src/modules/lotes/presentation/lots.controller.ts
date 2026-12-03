import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { parseInput } from '../../../shared/application/validation';
import type { AuthenticatedUser } from '../../auth/auth.types';
import { CurrentUser } from '../../seguridad/decorators/current-user.decorator';
import { RequirePermissions } from '../../seguridad/decorators/require-permissions.decorator';
import { RequireAnyPermission } from '../../seguridad/decorators/require-any-permission.decorator';
import { AccessTokenGuard } from '../../seguridad/guards/access-token.guard';
import { PermissionsGuard } from '../../seguridad/guards/permissions.guard';
import { LotsService } from '../application/lots.service';
import { fefoSchema, lotsQuerySchema, wasteSchema } from '../dto/lots.schemas';
@Controller('lots')
@UseGuards(AccessTokenGuard, PermissionsGuard)
export class LotsController {
  constructor(private readonly service: LotsService) {}
  @Get() @RequirePermissions('LOTES.VER') async list(@Query() q: Record<string, unknown>) {
    return { data: await this.service.list(parseInput(lotsQuerySchema, q)) };
  }
  @Get('fefo')
  @RequireAnyPermission('LOTES.VER', 'VENTAS.CREAR')
  async fefo(@Query() q: Record<string, unknown>) {
    const x = parseInput(fefoSchema, q);
    return { data: await this.service.fefo(x.warehouseId, x.productId, x.quantity) };
  }
  @Post('waste') @RequirePermissions('LOTES.MERMA') async waste(
    @Body() b: unknown,
    @CurrentUser() u: AuthenticatedUser,
  ) {
    return { data: await this.service.waste(parseInput(wasteSchema, b), u.id) };
  }
}
