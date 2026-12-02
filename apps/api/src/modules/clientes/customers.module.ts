import { Module } from '@nestjs/common';
import { CustomersService } from './application/customers.service';
import { CustomersRepository } from './infrastructure/customers.repository';
import { CustomersController } from './presentation/customers.controller';
@Module({ controllers: [CustomersController], providers: [CustomersService, CustomersRepository] })
export class CustomersModule {}
