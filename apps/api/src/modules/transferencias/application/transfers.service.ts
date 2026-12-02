import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { CreateTransferInput, ReceiveTransferInput } from '../dto/transfers.schemas';
import { TransfersRepository } from '../infrastructure/transfers.repository';
@Injectable()
export class TransfersService {
  constructor(private readonly repository: TransfersRepository) {}
  catalogs(branch: number, sourceWarehouse: number) {
    return this.repository.catalogs(branch, sourceWarehouse);
  }
  list(branch: number, status: string) {
    return this.repository.list(branch, status);
  }
  inTransit(branch: number) {
    return this.repository.inTransit(branch);
  }
  async detail(uuid: string, branch: number) {
    const x = await this.repository.detail(uuid, branch);
    if (!x) throw new NotFoundException('Transferencia inexistente');
    return x;
  }
  async create(x: CreateTransferInput, user: number, key?: string) {
    if (!(await this.repository.sourceBelongsToBranch(x.sourceWarehouseId, x.branchId)))
      throw new ForbiddenException('El almacén origen no pertenece a la sucursal activa');
    return this.repository.create(x, user, key ?? randomUUID());
  }
  async update(uuid: string, x: CreateTransferInput, user: number) {
    if (!(await this.repository.sourceBelongsToBranch(x.sourceWarehouseId, x.branchId)))
      throw new ForbiddenException('El almacén origen no pertenece a la sucursal activa');
    const id = await this.requireId(uuid, x.branchId, 'ORIGIN');
    await this.repository.update(id, x, user, randomUUID());
    return { updated: true };
  }
  async send(uuid: string, branch: number, user: number) {
    const id = await this.requireId(uuid, branch, 'ORIGIN');
    await this.repository.send(id, user, randomUUID());
    return { sent: true };
  }
  async receive(uuid: string, branch: number, x: ReceiveTransferInput, user: number) {
    const id = await this.requireId(uuid, branch, 'DESTINATION');
    return this.repository.receive(id, x, user, randomUUID());
  }
  async cancel(uuid: string, branch: number, reason: string, user: number) {
    const id = await this.requireId(uuid, branch, 'ORIGIN');
    await this.repository.cancel(id, reason, user, randomUUID());
    return { cancelled: true };
  }
  private async requireId(uuid: string, branch: number, side: 'ORIGIN' | 'DESTINATION' | 'ANY') {
    const id = await this.repository.internalId(uuid, branch, side);
    if (!id) throw new NotFoundException('Transferencia inexistente o no disponible en la sucursal activa');
    return id;
  }
}
