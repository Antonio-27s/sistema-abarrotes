import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { AdjustmentInput, TransferInput, WarehouseInput } from '../dto/inventory.schemas';
import { InventoryRepository } from '../infrastructure/inventory.repository';
@Injectable()
export class InventoryService {
  constructor(private readonly repository: InventoryRepository) {}
  warehouses(id: number) {
    return this.repository.warehouses(id);
  }
  stock(branch: number, warehouse: number, q: string) {
    return this.repository.stock(branch, warehouse, q);
  }
  saveWarehouse(x: WarehouseInput, user: number) {
    return this.repository.saveWarehouse(
      { id: x.id, sucursal_id: x.branchId, codigo: x.codigo, nombre: x.nombre, activo: x.activo },
      user,
      randomUUID(),
    );
  }
  adjust(x: AdjustmentInput, user: number) {
    return this.repository.adjust(x, user, randomUUID());
  }
  transfer(x: TransferInput, user: number) {
    return this.repository.transfer(x, user, randomUUID());
  }
  kardex(branch: number, product: number) {
    return this.repository.kardex(branch, product);
  }
}
