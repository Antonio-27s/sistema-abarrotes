import { reportQuerySchema } from './reports.schemas';
describe('reportQuerySchema', () => {
  it('acepta rango válido', () =>
    expect(reportQuerySchema.parse({ branchId: '1', from: '2026-12-01', to: '2026-12-31' }).branchId).toBe(
      1,
    ));
  it('rechaza rango invertido', () =>
    expect(() => reportQuerySchema.parse({ branchId: 1, from: '2026-12-31', to: '2026-12-01' })).toThrow());
});
