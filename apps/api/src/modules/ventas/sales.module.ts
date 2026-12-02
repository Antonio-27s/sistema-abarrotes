import { Module } from '@nestjs/common';
import { ReceiptPdfService } from './application/receipt-pdf.service';
import { SalesService } from './application/sales.service';
import { SalesRepository } from './infrastructure/sales.repository';
import { SalesController } from './presentation/sales.controller';

@Module({ controllers: [SalesController], providers: [SalesService, SalesRepository, ReceiptPdfService] })
export class SalesModule {}
