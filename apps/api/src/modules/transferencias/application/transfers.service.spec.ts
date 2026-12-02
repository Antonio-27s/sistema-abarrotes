import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { TransfersService } from './transfers.service';
describe('TransfersService branch boundaries', () => {
  const repository = {
    sourceBelongsToBranch: jest.fn(),
    create: jest.fn(),
    internalId: jest.fn(),
    send: jest.fn(),
    receive: jest.fn(),
    cancel: jest.fn(),
    update: jest.fn(),
  } as any;
  const service = new TransfersService(repository);
  beforeEach(() => jest.clearAllMocks());
  it('rechaza almacén origen fuera de la sucursal activa', async () => {
    repository.sourceBelongsToBranch.mockResolvedValue(false);
    await expect(
      service.create(
        { branchId: 1, sourceWarehouseId: 9, targetWarehouseId: 2, items: [{ productId: 1, quantity: 1 }] },
        1,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
  it('actualiza un borrador únicamente desde su sucursal origen', async () => {
    repository.sourceBelongsToBranch.mockResolvedValue(true);
    repository.internalId.mockResolvedValue(8);
    const input = {
      branchId: 1,
      sourceWarehouseId: 2,
      targetWarehouseId: 3,
      items: [{ productId: 4, quantity: 2 }],
    };
    await service.update('uuid', input, 7);
    expect(repository.internalId).toHaveBeenCalledWith('uuid', 1, 'ORIGIN');
    expect(repository.update).toHaveBeenCalled();
  });
  it('impide despachar desde la sucursal destino', async () => {
    repository.internalId.mockResolvedValue(null);
    await expect(service.send('uuid', 2, 1)).rejects.toBeInstanceOf(NotFoundException);
    expect(repository.internalId).toHaveBeenCalledWith('uuid', 2, 'ORIGIN');
  });
  it('limita recepción a la sucursal destino', async () => {
    repository.internalId.mockResolvedValue(4);
    repository.receive.mockResolvedValue([{ status: 'RECIBIDA_PARCIAL' }]);
    const input = { branchId: 2, items: [{ detailId: 1, quantity: 1, condition: 'CONFORME' as const }] };
    await service.receive('uuid', 2, input, 7);
    expect(repository.internalId).toHaveBeenCalledWith('uuid', 2, 'DESTINATION');
  });
});
