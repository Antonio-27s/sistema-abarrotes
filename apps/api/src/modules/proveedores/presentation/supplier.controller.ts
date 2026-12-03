import { Body, Controller, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { parseInput } from '../../../shared/application/validation';
import { CurrentUser } from '../../seguridad/decorators/current-user.decorator';
import { RequirePermissions } from '../../seguridad/decorators/require-permissions.decorator';
import { AccessTokenGuard } from '../../seguridad/guards/access-token.guard';
import { PermissionsGuard } from '../../seguridad/guards/permissions.guard';
import type { AuthenticatedUser } from '../../auth/auth.types';
import { saveSupplierSchema } from '../dto/supplier.schemas';
import { SupplierService } from '../application/supplier.service';
@Controller('suppliers')
@UseGuards(AccessTokenGuard, PermissionsGuard)
export class SupplierController {
  constructor(private readonly service: SupplierService) {}
  @Get() @RequirePermissions('PROVEEDORES.VER') async list(@Query('q') q = '') {
    return { data: await this.service.list(q) };
  }
  @Post() @RequirePermissions('PROVEEDORES.CREAR') async create(
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return { data: await this.service.save(parseInput(saveSupplierSchema, body), user.id) };
  }
  @Put(':id') @RequirePermissions('PROVEEDORES.EDITAR') async update(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const input = parseInput(saveSupplierSchema, {
      ...(typeof body === 'object' && body !== null ? body : {}),
      id: Number(id),
    });
    return { data: await this.service.save(input, user.id) };
  }
}
