import { BadRequestException } from '@nestjs/common';
import { AdministrationService } from './administration.service';
describe('AdministrationService', () => {
  it('rechaza UUID de usuario inexistente', async () => {
    const repository = { internalUserId: jest.fn().mockResolvedValue(null) };
    const service = new AdministrationService(repository as any);
    await expect(service.status('missing', false, 1)).rejects.toBeInstanceOf(BadRequestException);
  });
  it('asigna rol al usuario resuelto', async () => {
    const repository = { internalUserId: jest.fn().mockResolvedValue(8), assignRole: jest.fn() };
    const service = new AdministrationService(repository as any);
    await service.assign('uuid', { rolId: 2, sucursalId: 3, asignar: true }, 1);
    expect(repository.assignRole).toHaveBeenCalledWith(8, 2, 3, true, 1, expect.any(String));
  });
});
