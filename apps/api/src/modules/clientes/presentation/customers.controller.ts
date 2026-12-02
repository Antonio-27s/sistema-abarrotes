import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { parseInput } from '../../../shared/application/validation';
import type { AuthenticatedUser } from '../../auth/auth.types';
import { CurrentUser } from '../../seguridad/decorators/current-user.decorator';
import { RequirePermissions } from '../../seguridad/decorators/require-permissions.decorator';
import { AccessTokenGuard } from '../../seguridad/guards/access-token.guard';
import { PermissionsGuard } from '../../seguridad/guards/permissions.guard';
import { CustomersService } from '../application/customers.service';
import { customerSchema } from '../dto/customer.schemas';
@Controller('customers')
@UseGuards(AccessTokenGuard, PermissionsGuard)
export class CustomersController {
  constructor(private readonly service: CustomersService) {}
  @Get() @RequirePermissions('CLIENTES.VER') async search(@Query('q') q = '') {
    return { data: await this.service.search(q) };
  }
  @Post() @RequirePermissions('CLIENTES.CREAR') async save(
    @Body() b: unknown,
    @CurrentUser() u: AuthenticatedUser,
  ) {
    return { data: { id: await this.service.save(parseInput(customerSchema, b), u.id) } };
  }
}
