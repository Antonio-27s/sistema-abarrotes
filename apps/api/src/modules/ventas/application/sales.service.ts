import { Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { RegisterSaleInput } from '@abarrotes/contracts';
import type { z } from 'zod';
import type { salesHistoryQuerySchema } from '../dto/sales-history.schemas';
import type { RegisterReturnInput } from '../dto/return.schemas';
import { SalesRepository } from '../infrastructure/sales.repository';

type HistoryQuery = z.infer<typeof salesHistoryQuerySchema>;
@Injectable()
export class SalesService {
  constructor(private readonly repository: SalesRepository) {}
  context(branch: number, user: number) {
    return this.repository.context(branch, user);
  }
  history(query: HistoryQuery) {
    return this.repository.history({
      branchId: query.branchId,
      from: query.from,
      to: query.to,
      query: query.q,
      status: query.status,
    });
  }
  async detail(uuid: string) {
    const sale = await this.repository.detail(uuid);
    if (!sale) throw new NotFoundException('Venta inexistente');
    return sale;
  }
  async registerReturn(uuid: string, input: RegisterReturnInput, userId: number) {
    const id = await this.repository.internalId(uuid);
    if (!id) throw new NotFoundException('Venta inexistente');
    const result = await this.repository.registerReturn(id, input, userId, randomUUID());
    return result;
  }
  async cancel(uuid: string, reason: string, userId: number) {
    const id = await this.repository.internalId(uuid);
    if (!id) throw new NotFoundException('Venta inexistente');
    await this.repository.cancel(id, reason, userId, randomUUID());
    return { cancelled: true };
  }
  async register(input: RegisterSaleInput, userId: number, key?: string) {
    const requestId = key ?? randomUUID();
    const rows = await this.repository.register(input, userId, requestId);
    return {
      data: { id: rows[0]?.venta_uuid, voucherNumber: rows[0]?.comprobante_numero },
      meta: { requestId },
    };
  }
}
