import { adjustmentSchema, transferSchema } from './inventory.schemas';
describe('inventory schemas', () => {
  it('rechaza ajuste sin motivo suficiente', () =>
    expect(() =>
      adjustmentSchema.parse({
        branchId: 1,
        warehouseId: 1,
        productId: 1,
        nature: 'E',
        quantity: 1,
        cost: 2,
        reason: 'x',
      }),
    ).toThrow());
  it('rechaza transferencia sin cantidad positiva', () =>
    expect(() =>
      transferSchema.parse({
        branchId: 1,
        sourceWarehouseId: 1,
        targetWarehouseId: 2,
        productId: 1,
        quantity: 0,
      }),
    ).toThrow());
});
