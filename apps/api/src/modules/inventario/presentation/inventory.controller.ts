import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { parseInput } from '../../../shared/application/validation';
import type { AuthenticatedUser } from '../../auth/auth.types';
import { CurrentUser } from '../../seguridad/decorators/current-user.decorator';
import { RequirePermissions } from '../../seguridad/decorators/require-permissions.decorator';
import { AccessTokenGuard } from '../../seguridad/guards/access-token.guard';
import { PermissionsGuard } from '../../seguridad/guards/permissions.guard';
import { InventoryService } from '../application/inventory.service';
import { adjustmentSchema, transferSchema, warehouseSchema } from '../dto/inventory.schemas';
@Controller('inventory')
@UseGuards(AccessTokenGuard, PermissionsGuard)
export class InventoryController {
  constructor(private readonly service: InventoryService) {}
  @Get('warehouses') @RequirePermissions('INVENTARIO.VER') async warehouses(@Query('branchId') b: string) {
    return { data: await this.service.warehouses(Number(b)) };
  }
  @Post('warehouses') @RequirePermissions('ALMACENES.EDITAR') async warehouse(
    @Body() body: unknown,
    @CurrentUser() u: AuthenticatedUser,
  ) {
    return { data: await this.service.saveWarehouse(parseInput(warehouseSchema, body), u.id) };
  }
  @Get('stock') @RequirePermissions('INVENTARIO.VER') async stock(
    @Query('branchId') b: string,
    @Query('warehouseId') w = '',
    @Query('q') q = '',
  ) {
    return { data: await this.service.stock(Number(b), Number(w) || 0, q) };
  }
  @Post('adjustments') @RequirePermissions('INVENTARIO.AJUSTAR') async adjust(
    @Body() body: unknown,
    @CurrentUser() u: AuthenticatedUser,
  ) {
    await this.service.adjust(parseInput(adjustmentSchema, body), u.id);
    return { data: { created: true } };
  }
  @Post('transfers') @RequirePermissions('INVENTARIO.TRANSFERIR') async transfer(
    @Body() body: unknown,
    @CurrentUser() u: AuthenticatedUser,
  ) {
    await this.service.transfer(parseInput(transferSchema, body), u.id);
    return { data: { created: true } };
  }
  @Get('kardex') @RequirePermissions('INVENTARIO.VER') async kardex(
    @Query('branchId') b: string,
    @Query('productId') p: string,
  ) {
    return { data: await this.service.kardex(Number(b), Number(p)) };
  }
}
