import { Module } from '@nestjs/common';
import { PurchaseService } from './application/purchase.service';
import { PurchaseRepository } from './infrastructure/purchase.repository';
import { PurchaseController } from './presentation/purchase.controller';
@Module({ controllers: [PurchaseController], providers: [PurchaseService, PurchaseRepository] })
export class PurchasesModule {}
