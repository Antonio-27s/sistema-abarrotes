import { Module } from '@nestjs/common';
import { ConfigurationService } from './application/configuration.service';
import { ConfigurationRepository } from './infrastructure/configuration.repository';
import { ConfigurationController } from './presentation/configuration.controller';
@Module({
  controllers: [ConfigurationController],
  providers: [ConfigurationService, ConfigurationRepository],
})
export class ConfigurationModule {}
