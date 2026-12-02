import { presentationSchema, priceListSchema } from './pricing.schemas';
describe('pricing schemas', () => {
  it('acepta saco de 50 kg', () => {
    const x = presentationSchema.parse({
      productId: 1,
      code: 'SACO50',
      name: 'Saco 50 kg',
      unitCode: 'SA',
      conversionFactor: 50,
      salePrice: 180,
    });
    expect(x.conversionFactor).toBe(50);
  });
  it('rechaza factor cero', () =>
    expect(() =>
      presentationSchema.parse({
        productId: 1,
        code: 'X',
        name: 'Caja',
        unitCode: 'BX',
        conversionFactor: 0,
      }),
    ).toThrow());
  it('acepta lista con precio de presentación', () =>
    expect(
      priceListSchema.parse({
        branchId: 1,
        code: 'MAY',
        name: 'Mayorista',
        items: [{ productId: 1, presentationId: 2, price: 170 }],
      }).items,
    ).toHaveLength(1));
});
