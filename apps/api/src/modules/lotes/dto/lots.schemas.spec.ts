import { fefoSchema, lotsQuerySchema, wasteSchema } from './lots.schemas';
describe('lots schemas', () => {
  it('acepta filtro de vencidos', () =>
    expect(lotsQuerySchema.parse({ branchId: '1', status: 'VENCIDO' }).status).toBe('VENCIDO'));
  it('rechaza merma sin motivo', () =>
    expect(() =>
      wasteSchema.parse({ branchId: 1, warehouseId: 1, lotId: 1, quantity: 1, reason: 'x' }),
    ).toThrow());
  it('acepta solicitud FEFO', () =>
    expect(fefoSchema.parse({ warehouseId: '1', productId: '2', quantity: '3' }).quantity).toBe(3));
});
