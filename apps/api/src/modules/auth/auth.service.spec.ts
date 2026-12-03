import { UnauthorizedException } from '@nestjs/common';
import * as argon2 from 'argon2';
import { AuthService } from './auth.service';
jest.mock('argon2');
describe('AuthService', () => {
  const jwt = { signAsync: jest.fn().mockResolvedValue('access'), verifyAsync: jest.fn() };
  const config = {
    getOrThrow: jest.fn().mockReturnValue('secret'),
    get: jest.fn((_k: string, d: string) => d),
  };
  it('rechaza usuario inexistente', async () => {
    const repository = { findUser: jest.fn().mockResolvedValue(undefined) };
    const service = new AuthService(repository as any, jwt as any, config as any);
    await expect(service.login('none', 'password')).rejects.toBeInstanceOf(UnauthorizedException);
  });
  it('incluye roles y permisos por sucursal en el perfil', async () => {
    const profile = { id: 1, uuid: 'u', username: 'admin', name: 'Admin', roles: [], branches: [] };
    const access = [{ branchId: 2, roles: ['ADMIN'], permissions: ['VENTAS.CREAR'] }];
    const repository = {
      profile: jest.fn().mockResolvedValue(profile),
      branchAccess: jest.fn().mockResolvedValue(access),
    };
    const service = new AuthService(repository as any, jwt as any, config as any);
    await expect(service.getProfile(1)).resolves.toEqual({ ...profile, access });
    expect(repository.branchAccess).toHaveBeenCalledWith(1);
  });
  it('registra éxito y crea sesión', async () => {
    const user = {
      id: 1,
      uuid: 'u',
      username: 'admin',
      name: 'Admin',
      password_hash: 'hash',
      bloqueado_hasta: null,
    };
    const repository = {
      findUser: jest.fn().mockResolvedValue(user),
      registerSuccess: jest.fn(),
      createSession: jest.fn(),
    };
    (argon2.verify as jest.Mock).mockResolvedValue(true);
    const service = new AuthService(repository as any, jwt as any, config as any);
    const result = await service.login('admin', 'password');
    expect(repository.registerSuccess).toHaveBeenCalledWith(1);
    expect(repository.createSession).toHaveBeenCalled();
    expect(result.accessToken).toBe('access');
  });
});
