import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { parseInput } from '../../../shared/application/validation';
import type { AuthenticatedUser } from '../../auth/auth.types';
import { CurrentUser } from '../../seguridad/decorators/current-user.decorator';
import { RequirePermissions } from '../../seguridad/decorators/require-permissions.decorator';
import { AccessTokenGuard } from '../../seguridad/guards/access-token.guard';
import { PermissionsGuard } from '../../seguridad/guards/permissions.guard';
import { ConfigurationService } from '../application/configuration.service';
import { branchSchema, companySchema } from '../dto/configuration.schemas';
@Controller('configuration')
@UseGuards(AccessTokenGuard, PermissionsGuard)
export class ConfigurationController {
  constructor(private readonly service: ConfigurationService) {}
  @Get('companies') @RequirePermissions('CONFIGURACION.VER') async companies() {
    return { data: await this.service.companies() };
  }
  @Post('companies') @RequirePermissions('CONFIGURACION.EDITAR') async company(
    @Body() b: unknown,
    @CurrentUser() u: AuthenticatedUser,
  ) {
    return { data: await this.service.saveCompany(parseInput(companySchema, b), u.id) };
  }
  @Get('companies/:id/branches') @RequirePermissions('CONFIGURACION.VER') async branches(
    @Param('id') id: string,
  ) {
    return { data: await this.service.branches(Number(id)) };
  }
  @Post('branches') @RequirePermissions('CONFIGURACION.EDITAR') async branch(
    @Body() b: unknown,
    @CurrentUser() u: AuthenticatedUser,
  ) {
    return { data: await this.service.saveBranch(parseInput(branchSchema, b), u.id) };
  }
}
