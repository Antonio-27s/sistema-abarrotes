import { Module } from '@nestjs/common';
import { LotsService } from './application/lots.service';
import { LotsRepository } from './infrastructure/lots.repository';
import { LotsController } from './presentation/lots.controller';
@Module({ controllers: [LotsController], providers: [LotsService, LotsRepository] })
export class LotsModule {}
