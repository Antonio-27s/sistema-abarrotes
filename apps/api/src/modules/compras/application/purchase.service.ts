import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { RegisterPurchaseInput } from '../dto/purchase.schemas';
import { PurchaseRepository } from '../infrastructure/purchase.repository';
@Injectable()
export class PurchaseService {
  constructor(private readonly repository: PurchaseRepository) {}
  list(branchId: number) {
    return this.repository.list(branchId);
  }
  async register(input: RegisterPurchaseInput, userId: number, idempotencyKey?: string) {
    const rows = await this.repository.register(input, userId, idempotencyKey ?? randomUUID());
    const row = rows[0];
    return { id: row.compra_uuid, total: row.importe_total, balance: row.saldo_pendiente };
  }
  async cancel(id: number, reason: string, userId: number) {
    await this.repository.cancel(id, reason, userId, randomUUID());
    return { cancelled: true };
  }
  paymentMethods() {
    return this.repository.paymentMethods();
  }
}
