import { BadRequestException, Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';
import { randomUUID } from 'node:crypto';
import type { AssignmentInput, RoleInput, UserInput } from '../dto/administration.schemas';
import { AdministrationRepository } from '../infrastructure/administration.repository';
@Injectable()
export class AdministrationService {
  constructor(private readonly repository: AdministrationRepository) {}
  users(b: number) {
    return this.repository.users(b);
  }
  roles() {
    return this.repository.roles();
  }
  permissions() {
    return this.repository.permissions();
  }
  async createUser(x: UserInput, current: number) {
    const hash = await argon2.hash(x.password, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 1,
    });
    return this.repository.createUser(
      JSON.stringify({
        username: x.username,
        email: x.email,
        nombre: x.nombre,
        rol_id: x.rolId,
        sucursal_id: x.sucursalId,
      }),
      hash,
      current,
      randomUUID(),
    );
  }
  async status(uuid: string, active: boolean, current: number) {
    const id = await this.requireUser(uuid);
    await this.repository.changeStatus(id, active, current, randomUUID());
    return { updated: true };
  }
  async assign(uuid: string, x: AssignmentInput, current: number) {
    const id = await this.requireUser(uuid);
    await this.repository.assignRole(id, x.rolId, x.sucursalId, x.asignar, current, randomUUID());
    return { updated: true };
  }
  saveRole(x: RoleInput, current: number) {
    return this.repository.saveRole(JSON.stringify(x), current, randomUUID());
  }
  private async requireUser(uuid: string) {
    const id = await this.repository.internalUserId(uuid);
    if (!id) throw new BadRequestException('Usuario inexistente');
    return id;
  }
}
