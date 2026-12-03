import { Body, Controller, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { parseInput } from '../../../shared/application/validation';
import type { AuthenticatedUser } from '../../auth/auth.types';
import { CurrentUser } from '../../seguridad/decorators/current-user.decorator';
import { RequirePermissions } from '../../seguridad/decorators/require-permissions.decorator';
import { AccessTokenGuard } from '../../seguridad/guards/access-token.guard';
import { PermissionsGuard } from '../../seguridad/guards/permissions.guard';
import { ProductsService } from '../application/products.service';
import { brandSchema, categorySchema, productSchema } from '../dto/product.schemas';
@Controller('products')
@UseGuards(AccessTokenGuard, PermissionsGuard)
export class ProductsController {
  constructor(private readonly service: ProductsService) {}
  @Get() @RequirePermissions('PRODUCTOS.VER') async search(
    @Query('q') q = '',
    @Query('limit') limit = '50',
    @Query('priceListId') list = '',
  ) {
    return { data: await this.service.search(q, Number(limit), list ? Number(list) : null) };
  }
  @Get('catalogs') @RequirePermissions('PRODUCTOS.VER') async catalogs() {
    return { data: await this.service.catalogs() };
  }
  @Post() @RequirePermissions('PRODUCTOS.CREAR') async create(
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return { data: await this.service.saveProduct(parseInput(productSchema, body), user.id) };
  }
  @Put(':id') @RequirePermissions('PRODUCTOS.EDITAR') async update(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const productId = Number(id);
    const input = parseInput(productSchema, {
      ...(typeof body === 'object' && body !== null ? body : {}),
      id: productId,
    });
    return { data: await this.service.saveProduct(input, user.id) };
  }
  @Post('categories') @RequirePermissions('PRODUCTOS.CATALOGOS') async category(
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return { data: await this.service.saveCategory(parseInput(categorySchema, body), user.id) };
  }
  @Post('brands') @RequirePermissions('PRODUCTOS.CATALOGOS') async brand(
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return { data: await this.service.saveBrand(parseInput(brandSchema, body), user.id) };
  }
}
