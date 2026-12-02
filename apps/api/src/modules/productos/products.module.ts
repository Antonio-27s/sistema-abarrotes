import { Module } from '@nestjs/common';
import { ProductsService } from './application/products.service';
import { ProductsRepository } from './infrastructure/products.repository';
import { ProductsController } from './presentation/products.controller';
@Module({ controllers: [ProductsController], providers: [ProductsService, ProductsRepository] })
export class ProductsModule {}
