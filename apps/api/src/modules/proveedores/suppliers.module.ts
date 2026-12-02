import { Module } from '@nestjs/common';
import { SupplierService } from './application/supplier.service';
import { SupplierRepository } from './infrastructure/supplier.repository';
import { SupplierController } from './presentation/supplier.controller';
@Module({
  controllers: [SupplierController],
  providers: [SupplierService, SupplierRepository],
  exports: [SupplierService],
})
export class SuppliersModule {}
