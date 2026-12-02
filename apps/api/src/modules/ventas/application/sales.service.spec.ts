import { SalesService } from './sales.service';
describe('SalesService', () => {
  it('propaga idempotencia y mapea comprobante', async () => {
    const repository = {
      register: jest.fn().mockResolvedValue([{ venta_uuid: 'sale-1', comprobante_numero: 'B001-1' }]),
    } as any;
    const service = new SalesService(repository);
    const input = {
      branchId: 1,
      warehouseId: 1,
      cashShiftId: 1,
      voucherType: '03' as const,
      series: 'B001',
      items: [],
      payments: [],
    };
    const result = await service.register(input, 7, 'key-1');
    expect(repository.register).toHaveBeenCalledWith(input, 7, 'key-1');
    expect(result.data.voucherNumber).toBe('B001-1');
  });
});
