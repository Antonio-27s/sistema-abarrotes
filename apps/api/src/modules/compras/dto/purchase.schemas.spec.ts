import { registerPurchaseSchema } from './purchase.schemas';
describe('registerPurchaseSchema', () => {
  const valid = {
    branchId: 1,
    warehouseId: 1,
    supplierId: 1,
    voucherType: '01',
    series: 'F001',
    number: '123',
    issueDate: '2026-12-01',
    details: [{ productId: 1, quantity: 2, unitCost: 10 }],
    payments: [],
  };
  it('aplica descuento cero por defecto', () => {
    const result = registerPurchaseSchema.parse(valid);
    expect(result.details[0].discount).toBe(0);
  });
  it('rechaza compras sin detalles', () => {
    expect(() => registerPurchaseSchema.parse({ ...valid, details: [] })).toThrow();
  });
  it('rechaza cantidades negativas', () => {
    expect(() =>
      registerPurchaseSchema.parse({ ...valid, details: [{ productId: 1, quantity: -1, unitCost: 10 }] }),
    ).toThrow();
  });
});
