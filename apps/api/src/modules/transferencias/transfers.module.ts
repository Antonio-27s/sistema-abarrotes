import { Module } from '@nestjs/common';
import { TransfersService } from './application/transfers.service';
import { TransfersRepository } from './infrastructure/transfers.repository';
import { TransfersController } from './presentation/transfers.controller';
import { TransferDocumentPdfService } from './application/transfer-document-pdf.service';
@Module({
  controllers: [TransfersController],
  providers: [TransfersService, TransfersRepository, TransferDocumentPdfService],
})
export class TransfersModule {}
