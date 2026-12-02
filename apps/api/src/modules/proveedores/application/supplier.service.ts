import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { SaveSupplierInput } from '../dto/supplier.schemas';
import { SupplierRepository } from '../infrastructure/supplier.repository';
@Injectable()
export class SupplierService {
  constructor(private readonly repository: SupplierRepository) {}
  list(search = '') {
    return this.repository.list(search.trim());
  }
  async save(input: SaveSupplierInput, userId: number) {
    return { id: await this.repository.save(input, userId, randomUUID()) };
  }
}
