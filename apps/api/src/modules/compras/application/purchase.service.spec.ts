import { PurchaseService } from './purchase.service';
describe('PurchaseService', () => {
  it('respeta la clave de idempotencia recibida', async () => {
    const repository = {
      register: jest
        .fn()
        .mockResolvedValue([{ compra_uuid: 'uuid-1', importe_total: '23.60', saldo_pendiente: '0' }]),
    } as any;
    const service = new PurchaseService(repository);
    const input = {
      branchId: 1,
      warehouseId: 1,
      supplierId: 1,
      voucherType: '01',
      series: 'F001',
      number: '1',
      issueDate: '2026-12-01',
      details: [{ productId: 1, quantity: 2, unitCost: 10, discount: 0 }],
      payments: [],
    };
    const result = await service.register(input, 9, 'request-1');
    expect(repository.register).toHaveBeenCalledWith(input, 9, 'request-1');
    expect(result).toEqual({ id: 'uuid-1', total: '23.60', balance: '0' });
  });
});
