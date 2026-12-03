import { ForbiddenException } from '@nestjs/common';
import { PermissionsGuard } from './permissions.guard';

describe('PermissionsGuard', () => {
  const context = {
    getHandler: jest.fn(),
    getClass: jest.fn(),
    switchToHttp: () => ({
      getRequest: () => ({
        user: { id: 7 },
        headers: { 'x-branch-id': '3' },
        query: {},
        body: {},
      }),
    }),
  } as any;

  function guardWith(permissions: string[], anyPermissions: string[], allowed: string[]) {
    const reflector = {
      getAllAndOverride: jest.fn((key: string) =>
        key === 'required_permissions'
          ? permissions
          : key === 'any_required_permissions'
            ? anyPermissions
            : [],
      ),
    };
    const prisma = {
      $queryRaw: jest.fn((query: { values?: unknown[] }) =>
        Promise.resolve([{ allowed: allowed.includes(String(query.values?.[2])) }]),
      ),
    };
    return new PermissionsGuard(reflector as any, prisma as any);
  }

  it('permite cuando el usuario tiene el permiso requerido', async () => {
    await expect(guardWith(['VENTAS.CREAR'], [], ['VENTAS.CREAR']).canActivate(context)).resolves.toBe(true);
  });

  it('acepta cualquiera de los permisos alternativos', async () => {
    await expect(
      guardWith([], ['LOTES.VER', 'VENTAS.CREAR'], ['VENTAS.CREAR']).canActivate(context),
    ).resolves.toBe(true);
  });

  it('exige todos los permisos declarados con RequirePermissions', async () => {
    await expect(
      guardWith(['PRODUCTOS.CREAR', 'PRODUCTOS.EDITAR'], [], ['PRODUCTOS.CREAR']).canActivate(context),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rechaza cuando no tiene ningún permiso alternativo', async () => {
    await expect(
      guardWith([], ['LOTES.VER', 'VENTAS.CREAR'], []).canActivate(context),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
