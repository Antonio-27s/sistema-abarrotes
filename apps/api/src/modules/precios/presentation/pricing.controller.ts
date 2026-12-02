import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { parseInput } from '../../../shared/application/validation';
import type { AuthenticatedUser } from '../../auth/auth.types';
import { CurrentUser } from '../../seguridad/decorators/current-user.decorator';
import { RequirePermissions } from '../../seguridad/decorators/require-permissions.decorator';
import { AccessTokenGuard } from '../../seguridad/guards/access-token.guard';
import { PermissionsGuard } from '../../seguridad/guards/permissions.guard';
import { PricingService } from '../application/pricing.service';
import { presentationSchema, priceListSchema } from '../dto/pricing.schemas';
@Controller('pricing')
@UseGuards(AccessTokenGuard, PermissionsGuard)
export class PricingController {
  constructor(private readonly service: PricingService) {}
  @Get('products/:id/presentations') @RequirePermissions('PRECIOS.VER') async presentations(
    @Param('id') id: string,
    @Query('priceListId') list?: string,
  ) {
    return { data: await this.service.presentations(Number(id), list ? Number(list) : null) };
  }
  @Post('presentations') @RequirePermissions('PRECIOS.EDITAR') async presentation(
    @Body() b: unknown,
    @CurrentUser() u: AuthenticatedUser,
  ) {
    return { data: { id: await this.service.savePresentation(parseInput(presentationSchema, b), u.id) } };
  }
  @Get('lists') @RequirePermissions('PRECIOS.VER') async lists(@Query('branchId') b: string) {
    return { data: await this.service.lists(Number(b)) };
  }
  @Get('lists/:id/items') @RequirePermissions('PRECIOS.VER') async items(@Param('id') id: string) {
    return { data: await this.service.items(Number(id)) };
  }
  @Post('lists') @RequirePermissions('PRECIOS.EDITAR') async list(
    @Body() b: unknown,
    @CurrentUser() u: AuthenticatedUser,
  ) {
    return { data: { id: await this.service.saveList(parseInput(priceListSchema, b), u.id) } };
  }
}
