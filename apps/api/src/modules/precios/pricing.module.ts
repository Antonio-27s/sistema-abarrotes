import { Module } from '@nestjs/common';
import { PricingService } from './application/pricing.service';
import { PricingRepository } from './infrastructure/pricing.repository';
import { PricingController } from './presentation/pricing.controller';
@Module({ controllers: [PricingController], providers: [PricingService, PricingRepository] })
export class PricingModule {}
