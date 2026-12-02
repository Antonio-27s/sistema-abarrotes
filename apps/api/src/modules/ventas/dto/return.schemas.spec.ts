import { registerReturnSchema } from './return.schemas';
describe('registerReturnSchema', () => {
  it('rechaza devolución sin productos', () =>
    expect(() =>
      registerReturnSchema.parse({ reason: 'Producto dañado', series: 'FC01', items: [], refunds: [] }),
    ).toThrow());
  it('acepta devolución con reembolso y turno', () => {
    const x = registerReturnSchema.parse({
      reason: 'Producto dañado',
      series: 'FC01',
      items: [{ saleDetailId: 1, quantity: 1 }],
      refunds: [{ paymentMethodId: 1, cashShiftId: 2, amount: 10 }],
    });
    expect(x.refunds[0].cashShiftId).toBe(2);
  });
});
