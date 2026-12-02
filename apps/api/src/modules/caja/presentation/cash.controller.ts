import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { parseInput } from '../../../shared/application/validation';
import type { AuthenticatedUser } from '../../auth/auth.types';
import { CurrentUser } from '../../seguridad/decorators/current-user.decorator';
import { RequirePermissions } from '../../seguridad/decorators/require-permissions.decorator';
import { AccessTokenGuard } from '../../seguridad/guards/access-token.guard';
import { PermissionsGuard } from '../../seguridad/guards/permissions.guard';
import { CashService } from '../application/cash.service';
import {
  cashMovementSchema,
  cashRegisterSchema,
  closeShiftSchema,
  openShiftSchema,
} from '../dto/cash.schemas';
@Controller('cash')
@UseGuards(AccessTokenGuard, PermissionsGuard)
export class CashController {
  constructor(private readonly service: CashService) {}
  @Get('registers') @RequirePermissions('CAJA.VER') async registers(@Query('branchId') b: string) {
    return { data: await this.service.registers(Number(b)) };
  }
  @Post('registers') @RequirePermissions('CAJA.CONFIGURAR') async register(
    @Body() b: unknown,
    @CurrentUser() u: AuthenticatedUser,
  ) {
    return { data: await this.service.saveRegister(parseInput(cashRegisterSchema, b), u.id) };
  }
  @Post('shifts/open') @RequirePermissions('CAJA.ABRIR') async open(
    @Body() b: unknown,
    @CurrentUser() u: AuthenticatedUser,
  ) {
    return { data: await this.service.open(parseInput(openShiftSchema, b), u.id) };
  }
  @Get('shifts/:id') @RequirePermissions('CAJA.VER') async detail(@Param('id') id: string) {
    return { data: await this.service.detail(Number(id)) };
  }
  @Post('movements') @RequirePermissions('CAJA.MOVIMIENTO') async movement(
    @Body() b: unknown,
    @CurrentUser() u: AuthenticatedUser,
  ) {
    return { data: await this.service.movement(parseInput(cashMovementSchema, b), u.id) };
  }
  @Post('shifts/close') @RequirePermissions('CAJA.CERRAR') async close(
    @Body() b: unknown,
    @CurrentUser() u: AuthenticatedUser,
  ) {
    return { data: await this.service.close(parseInput(closeShiftSchema, b), u.id) };
  }
}
