import { Module } from '@nestjs/common';
import { CashService } from './application/cash.service';
import { CashRepository } from './infrastructure/cash.repository';
import { CashController } from './presentation/cash.controller';
@Module({ controllers: [CashController], providers: [CashService, CashRepository] })
export class CashModule {}
