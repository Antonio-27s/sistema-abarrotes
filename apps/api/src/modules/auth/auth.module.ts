import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AccessTokenGuard } from '../seguridad/guards/access-token.guard';
import { PermissionsGuard } from '../seguridad/guards/permissions.guard';
import { AuthRepository } from './auth.repository';

@Global()
@Module({
  imports: [JwtModule.register({})],
  controllers: [AuthController],
  providers: [AuthService, AuthRepository, AccessTokenGuard, PermissionsGuard],
  exports: [AuthService, AccessTokenGuard, PermissionsGuard],
})
export class AuthModule {}
