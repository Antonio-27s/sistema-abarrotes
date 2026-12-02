import { cancelSaleSchema, salesHistoryQuerySchema } from './sales-history.schemas';
describe('sales history schemas', () => {
  it('acepta filtros vacíos', () => expect(salesHistoryQuerySchema.parse({ branchId: '1' }).status).toBe(''));
  it('rechaza rango con fecha inválida', () =>
    expect(() => salesHistoryQuerySchema.parse({ branchId: 1, from: '2026-99-10' })).toThrow());
  it('exige motivo de anulación', () => expect(() => cancelSaleSchema.parse({ reason: 'no' })).toThrow());
});
