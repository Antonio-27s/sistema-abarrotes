import { Module } from '@nestjs/common';
import { AdministrationService } from './application/administration.service';
import { AdministrationRepository } from './infrastructure/administration.repository';
import { AdministrationController } from './presentation/administration.controller';
@Module({
  controllers: [AdministrationController],
  providers: [AdministrationService, AdministrationRepository],
})
export class AdministrationModule {}
