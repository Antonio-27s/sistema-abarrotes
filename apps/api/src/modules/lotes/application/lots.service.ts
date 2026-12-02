import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { LotsQuery, WasteInput } from '../dto/lots.schemas';
import { LotsRepository } from '../infrastructure/lots.repository';
@Injectable()
export class LotsService {
  constructor(private readonly repository: LotsRepository) {}
  list(q: LotsQuery) {
    return this.repository.list(q);
  }
  fefo(w: number, p: number, q: number) {
    return this.repository.fefo(w, p, q);
  }
  async waste(x: WasteInput, user: number) {
    await this.repository.waste(x, user, randomUUID());
    return { created: true };
  }
}
