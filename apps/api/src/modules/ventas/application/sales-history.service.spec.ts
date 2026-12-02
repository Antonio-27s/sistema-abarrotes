import { NotFoundException } from '@nestjs/common';
import { SalesService } from './sales.service';
describe('SalesService history', () => {
  it('rechaza anular una venta inexistente', async () => {
    const repository = { internalId: jest.fn().mockResolvedValue(null) };
    const service = new SalesService(repository as any);
    await expect(service.cancel('uuid', 'Motivo válido', 1)).rejects.toBeInstanceOf(NotFoundException);
  });
  it('anula usando el id interno', async () => {
    const repository = { internalId: jest.fn().mockResolvedValue(20), cancel: jest.fn() };
    const service = new SalesService(repository as any);
    await service.cancel('uuid', 'Motivo válido', 7);
    expect(repository.cancel).toHaveBeenCalledWith(20, 'Motivo válido', 7, expect.any(String));
  });
});
