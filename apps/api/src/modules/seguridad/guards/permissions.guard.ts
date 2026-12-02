import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/infrastructure/database/prisma.service';
import { PERMISSIONS_KEY } from '../decorators/require-permissions.decorator';
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}
  async canActivate(ctx: ExecutionContext) {
    const permissions =
      this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [ctx.getHandler(), ctx.getClass()]) ?? [];
    if (!permissions.length) return true;
    const req = ctx.switchToHttp().getRequest();
    const branchId = Number(req.body?.branchId ?? req.query?.branchId ?? req.headers['x-branch-id']);
    if (!Number.isInteger(branchId) || branchId <= 0) throw new ForbiddenException('Sucursal requerida');
    for (const permission of permissions) {
      const rows = await this.prisma.$queryRaw<Array<{ allowed: boolean }>>(
        Prisma.sql`SELECT seguridad.fn_tiene_permiso(${req.user.id}::bigint,${branchId}::bigint,${permission}) AS allowed`,
      );
      if (!rows[0]?.allowed) throw new ForbiddenException(`Permiso requerido: ${permission}`);
    }
    return true;
  }
}
