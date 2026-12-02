import { Body, Controller, Get, Headers, Param, Post, Query, UseGuards } from '@nestjs/common';
import { parseInput } from '../../../shared/application/validation';
import { CurrentUser } from '../../seguridad/decorators/current-user.decorator';
import { RequirePermissions } from '../../seguridad/decorators/require-permissions.decorator';
import { AccessTokenGuard } from '../../seguridad/guards/access-token.guard';
import { PermissionsGuard } from '../../seguridad/guards/permissions.guard';
import type { AuthenticatedUser } from '../../auth/auth.types';
import { cancelPurchaseSchema, registerPurchaseSchema } from '../dto/purchase.schemas';
import { PurchaseService } from '../application/purchase.service';
@Controller('purchases')
@UseGuards(AccessTokenGuard, PermissionsGuard)
export class PurchaseController {
  constructor(private readonly service: PurchaseService) {}
  @Get() @RequirePermissions('COMPRAS.VER') async list(@Query('branchId') branchId: string) {
    return { data: await this.service.list(Number(branchId)) };
  }
  @Get('payment-methods') @RequirePermissions('COMPRAS.VER') async methods() {
    return { data: await this.service.paymentMethods() };
  }
  @Post() @RequirePermissions('COMPRAS.CREAR') async register(
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
    @Headers('idempotency-key') key?: string,
  ) {
    return { data: await this.service.register(parseInput(registerPurchaseSchema, body), user.id, key) };
  }
  @Post(':id/cancel') @RequirePermissions('COMPRAS.ANULAR') async cancel(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const input = parseInput(cancelPurchaseSchema, body);
    return { data: await this.service.cancel(Number(id), input.reason, user.id) };
  }
}
