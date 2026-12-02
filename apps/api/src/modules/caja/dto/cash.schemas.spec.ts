import { cashMovementSchema, closeShiftSchema, openShiftSchema } from './cash.schemas';
describe('cash schemas', () => {
  it('rechaza apertura negativa', () =>
    expect(() => openShiftSchema.parse({ branchId: 1, cashRegisterId: 1, openingAmount: -1 })).toThrow());
  it('rechaza movimiento con importe cero', () =>
    expect(() =>
      cashMovementSchema.parse({ branchId: 1, shiftId: 1, type: 'INGRESO', concept: 'Cambio', amount: 0 }),
    ).toThrow());
  it('acepta cierre con conteo cero', () =>
    expect(closeShiftSchema.parse({ branchId: 1, shiftId: 1, countedAmount: 0 }).countedAmount).toBe(0));
});
