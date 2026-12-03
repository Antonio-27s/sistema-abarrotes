import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/infrastructure/database/prisma.service';
import { PERMISSIONS_KEY } from '../decorators/require-permissions.decorator';
import { ANY_PERMISSIONS_KEY } from '../decorators/require-any-permission.decorator';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(ctx: ExecutionContext) {
    const permissions =
      this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [ctx.getHandler(), ctx.getClass()]) ?? [];
    const anyPermissions =
      this.reflector.getAllAndOverride<string[]>(ANY_PERMISSIONS_KEY, [ctx.getHandler(), ctx.getClass()]) ??
      [];
    if (!permissions.length && !anyPermissions.length) return true;

    const req = ctx.switchToHttp().getRequest();
    const branchId = Number(req.body?.branchId ?? req.query?.branchId ?? req.headers['x-branch-id']);
    if (!Number.isInteger(branchId) || branchId <= 0) throw new ForbiddenException('Sucursal requerida');

    for (const permission of permissions) {
      if (!(await this.hasPermission(req.user.id, branchId, permission)))
        throw new ForbiddenException(`Permiso requerido: ${permission}`);
    }

    if (anyPermissions.length) {
      for (const permission of anyPermissions) {
        if (await this.hasPermission(req.user.id, branchId, permission)) return true;
      }
      throw new ForbiddenException(`Permiso requerido: ${anyPermissions.join(' o ')}`);
    }
    return true;
  }

  private async hasPermission(userId: number, branchId: number, permission: string) {
    const rows = await this.prisma.$queryRaw<Array<{ allowed: boolean }>>(
      Prisma.sql`SELECT seguridad.fn_tiene_permiso(${userId}::bigint,${branchId}::bigint,${permission}) AS allowed`,
    );
    return Boolean(rows[0]?.allowed);
  }
}
