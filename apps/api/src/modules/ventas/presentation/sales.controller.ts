import { Body, Controller, Get, Headers, Param, Post, Query, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { registerSaleSchema } from '@abarrotes/contracts';
import { parseInput } from '../../../shared/application/validation';
import type { AuthenticatedUser } from '../../auth/auth.types';
import { CurrentUser } from '../../seguridad/decorators/current-user.decorator';
import { RequirePermissions } from '../../seguridad/decorators/require-permissions.decorator';
import { AccessTokenGuard } from '../../seguridad/guards/access-token.guard';
import { PermissionsGuard } from '../../seguridad/guards/permissions.guard';
import { SalesService } from '../application/sales.service';
import { ReceiptPdfService } from '../application/receipt-pdf.service';
import { cancelSaleSchema, salesHistoryQuerySchema } from '../dto/sales-history.schemas';
import { registerReturnSchema } from '../dto/return.schemas';

@Controller('sales')
@UseGuards(AccessTokenGuard, PermissionsGuard)
export class SalesController {
  constructor(
    private readonly service: SalesService,
    private readonly pdf: ReceiptPdfService,
  ) {}
  @Get('context') @RequirePermissions('VENTAS.CREAR') async context(
    @Query('branchId') branch: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return { data: await this.service.context(Number(branch), user.id) };
  }
  @Get() @RequirePermissions('VENTAS.VER') async history(@Query() query: Record<string, unknown>) {
    return { data: await this.service.history(parseInput(salesHistoryQuerySchema, query)) };
  }
  @Get(':id/receipt.pdf') @RequirePermissions('VENTAS.VER') async receipt(
    @Param('id') id: string,
    @Res() response: Response,
  ) {
    const sale = await this.service.detail(id);
    const bytes = await this.pdf.generate(sale);
    response.setHeader('Content-Type', 'application/pdf');
    response.setHeader('Content-Disposition', `inline; filename="comprobante-${id}.pdf"`);
    response.send(Buffer.from(bytes));
  }
  @Get(':id') @RequirePermissions('VENTAS.VER') async detail(@Param('id') id: string) {
    return { data: await this.service.detail(id) };
  }
  @Post(':id/returns') @RequirePermissions('VENTAS.DEVOLVER') async registerReturn(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return { data: await this.service.registerReturn(id, parseInput(registerReturnSchema, body), user.id) };
  }
  @Post(':id/cancel') @RequirePermissions('VENTAS.ANULAR') async cancel(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const input = parseInput(cancelSaleSchema, body);
    return { data: await this.service.cancel(id, input.reason, user.id) };
  }
  @Post() @RequirePermissions('VENTAS.CREAR') register(
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
    @Headers('idempotency-key') key?: string,
  ) {
    return this.service.register(parseInput(registerSaleSchema, body), user.id, key);
  }
}
