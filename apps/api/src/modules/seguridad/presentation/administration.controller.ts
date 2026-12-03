import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { parseInput } from '../../../shared/application/validation';
import type { AuthenticatedUser } from '../../auth/auth.types';
import { AdministrationService } from '../application/administration.service';
import { assignmentSchema, roleSchema, statusSchema, userSchema } from '../dto/administration.schemas';
import { CurrentUser } from '../decorators/current-user.decorator';
import { RequirePermissions } from '../decorators/require-permissions.decorator';
import { RequireAnyPermission } from '../decorators/require-any-permission.decorator';
import { AccessTokenGuard } from '../guards/access-token.guard';
import { PermissionsGuard } from '../guards/permissions.guard';
@Controller('administration')
@UseGuards(AccessTokenGuard, PermissionsGuard)
export class AdministrationController {
  constructor(private readonly service: AdministrationService) {}
  @Get('users') @RequirePermissions('USUARIOS.VER') async users(@Query('branchId') b: string) {
    return { data: await this.service.users(Number(b)) };
  }
  @Post('users') @RequirePermissions('USUARIOS.CREAR') async user(
    @Body() b: unknown,
    @CurrentUser() u: AuthenticatedUser,
  ) {
    return { data: await this.service.createUser(parseInput(userSchema, b), u.id) };
  }
  @Patch('users/:id/status') @RequirePermissions('USUARIOS.EDITAR') async status(
    @Param('id') id: string,
    @Body() b: unknown,
    @CurrentUser() u: AuthenticatedUser,
  ) {
    return { data: await this.service.status(id, parseInput(statusSchema, b).activo, u.id) };
  }
  @Post('users/:id/roles') @RequirePermissions('USUARIOS.EDITAR') async assign(
    @Param('id') id: string,
    @Body() b: unknown,
    @CurrentUser() u: AuthenticatedUser,
  ) {
    return { data: await this.service.assign(id, parseInput(assignmentSchema, b), u.id) };
  }
  @Get('roles')
  @RequireAnyPermission('USUARIOS.VER', 'ROLES.EDITAR')
  async roles() {
    return { data: await this.service.roles() };
  }
  @Post('roles') @RequirePermissions('ROLES.EDITAR') async role(
    @Body() b: unknown,
    @CurrentUser() u: AuthenticatedUser,
  ) {
    return { data: await this.service.saveRole(parseInput(roleSchema, b), u.id) };
  }
  @Get('permissions')
  @RequireAnyPermission('USUARIOS.VER', 'ROLES.EDITAR')
  async permissions() {
    return { data: await this.service.permissions() };
  }
}
