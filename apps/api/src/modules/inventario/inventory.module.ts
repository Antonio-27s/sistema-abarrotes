import { Module } from '@nestjs/common';
import { InventoryService } from './application/inventory.service';
import { InventoryRepository } from './infrastructure/inventory.repository';
import { InventoryController } from './presentation/inventory.controller';
@Module({ controllers: [InventoryController], providers: [InventoryService, InventoryRepository] })
export class InventoryModule {}
