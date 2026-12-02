import { createTransferSchema, receiveTransferSchema } from './transfers.schemas';
describe('transfer schemas', () => {
  it('rechaza fecha estimada con formato inválido', () =>
    expect(() =>
      createTransferSchema.parse({
        branchId: 1,
        sourceWarehouseId: 1,
        targetWarehouseId: 2,
        expectedDeliveryDate: '15/01/2027',
        items: [{ productId: 1, quantity: 1 }],
      }),
    ).toThrow());
  it('rechaza almacenes iguales', () =>
    expect(() =>
      createTransferSchema.parse({
        branchId: 1,
        sourceWarehouseId: 2,
        targetWarehouseId: 2,
        items: [{ productId: 1, quantity: 1 }],
      }),
    ).toThrow());
  it('acepta recepción parcial', () =>
    expect(
      receiveTransferSchema.parse({ branchId: 1, items: [{ detailId: 3, quantity: 2 }] }).items[0].quantity,
    ).toBe(2));
  it('exige motivo para productos dañados', () =>
    expect(() =>
      receiveTransferSchema.parse({
        branchId: 1,
        items: [{ detailId: 3, quantity: 2, condition: 'DANADO' }],
      }),
    ).toThrow());
  it('rechaza transferencia vacía', () =>
    expect(() =>
      createTransferSchema.parse({ branchId: 1, sourceWarehouseId: 1, targetWarehouseId: 2, items: [] }),
    ).toThrow());
});
