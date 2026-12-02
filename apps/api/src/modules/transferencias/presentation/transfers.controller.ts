import { Body, Controller, Get, Headers, Param, Post, Put, Query, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { parseInput } from '../../../shared/application/validation';
import type { AuthenticatedUser } from '../../auth/auth.types';
import { CurrentUser } from '../../seguridad/decorators/current-user.decorator';
import { RequirePermissions } from '../../seguridad/decorators/require-permissions.decorator';
import { AccessTokenGuard } from '../../seguridad/guards/access-token.guard';
import { PermissionsGuard } from '../../seguridad/guards/permissions.guard';
import { TransfersService } from '../application/transfers.service';
import { TransferDocumentPdfService } from '../application/transfer-document-pdf.service';
import { cancelTransferSchema, createTransferSchema, receiveTransferSchema } from '../dto/transfers.schemas';
@Controller('transfers')
@UseGuards(AccessTokenGuard, PermissionsGuard)
export class TransfersController {
  constructor(
    private readonly service: TransfersService,
    private readonly pdf: TransferDocumentPdfService,
  ) {}
  @Get('catalogs') @RequirePermissions('TRANSFERENCIAS.VER') async catalogs(
    @Query('branchId') b: string,
    @Query('sourceWarehouseId') w = '',
  ) {
    return { data: await this.service.catalogs(Number(b), Number(w) || 0) };
  }
  @Get('in-transit') @RequirePermissions('TRANSFERENCIAS.VER') async inTransit(@Query('branchId') b: string) {
    return { data: await this.service.inTransit(Number(b)) };
  }
  @Get() @RequirePermissions('TRANSFERENCIAS.VER') async list(
    @Query('branchId') b: string,
    @Query('status') s = '',
  ) {
    return { data: await this.service.list(Number(b), s) };
  }
  @Get(':id/document.pdf') @RequirePermissions('TRANSFERENCIAS.VER') async document(
    @Param('id') id: string,
    @Headers('x-branch-id') branch: string,
    @Res() response: Response,
  ) {
    const data = await this.service.detail(id, Number(branch));
    const bytes = await this.pdf.generate(data as Record<string, unknown>);
    response.setHeader('Content-Type', 'application/pdf');
    response.setHeader('Content-Disposition', `inline; filename="transferencia-${id}.pdf"`);
    response.send(Buffer.from(bytes));
  }
  @Get(':id') @RequirePermissions('TRANSFERENCIAS.VER') async detail(
    @Param('id') id: string,
    @Headers('x-branch-id') branch: string,
  ) {
    return { data: await this.service.detail(id, Number(branch)) };
  }
  @Post() @RequirePermissions('TRANSFERENCIAS.CREAR') async create(
    @Body() b: unknown,
    @CurrentUser() u: AuthenticatedUser,
    @Headers('idempotency-key') key?: string,
  ) {
    return { data: await this.service.create(parseInput(createTransferSchema, b), u.id, key) };
  }
  @Put(':id') @RequirePermissions('TRANSFERENCIAS.CREAR') async update(
    @Param('id') id: string,
    @Body() b: unknown,
    @CurrentUser() u: AuthenticatedUser,
  ) {
    const x = parseInput(createTransferSchema, b);
    return { data: await this.service.update(id, x, u.id) };
  }
  @Post(':id/send') @RequirePermissions('TRANSFERENCIAS.CREAR') async send(
    @Param('id') id: string,
    @Headers('x-branch-id') branch: string,
    @CurrentUser() u: AuthenticatedUser,
  ) {
    return { data: await this.service.send(id, Number(branch), u.id) };
  }
  @Post(':id/receive') @RequirePermissions('TRANSFERENCIAS.RECIBIR') async receive(
    @Param('id') id: string,
    @Body() b: unknown,
    @CurrentUser() u: AuthenticatedUser,
  ) {
    const x = parseInput(receiveTransferSchema, b);
    return { data: await this.service.receive(id, x.branchId, x, u.id) };
  }
  @Post(':id/cancel') @RequirePermissions('TRANSFERENCIAS.CANCELAR') async cancel(
    @Param('id') id: string,
    @Body() b: unknown,
    @CurrentUser() u: AuthenticatedUser,
  ) {
    const x = parseInput(cancelTransferSchema, b);
    return { data: await this.service.cancel(id, x.branchId, x.reason, u.id) };
  }
}
