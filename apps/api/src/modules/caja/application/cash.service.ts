import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type {
  CashMovementInput,
  CashRegisterInput,
  CloseShiftInput,
  OpenShiftInput,
} from '../dto/cash.schemas';
import { CashRepository } from '../infrastructure/cash.repository';
@Injectable()
export class CashService {
  constructor(private readonly repository: CashRepository) {}
  registers(branch: number) {
    return this.repository.registers(branch);
  }
  saveRegister(x: CashRegisterInput, user: number) {
    return this.repository.saveRegister(
      { id: x.id, sucursal_id: x.branchId, codigo: x.code, nombre: x.name, activo: x.active },
      user,
      randomUUID(),
    );
  }
  open(x: OpenShiftInput, user: number) {
    return this.repository.openShift(x, user, randomUUID());
  }
  movement(x: CashMovementInput, user: number) {
    return this.repository.movement(x.shiftId, x.type, x.concept, x.amount, user, randomUUID());
  }
  close(x: CloseShiftInput, user: number) {
    return this.repository.close(x.shiftId, x.countedAmount, user, randomUUID());
  }
  async detail(shift: number) {
    const [summary, movements] = await Promise.all([
      this.repository.summary(shift),
      this.repository.movements(shift),
    ]);
    return { summary: (summary as unknown[])[0], movements };
  }
}
