import { z } from 'zod';
export const cashRegisterSchema = z.object({
  id: z.number().int().positive().optional(),
  branchId: z.number().int().positive(),
  code: z.string().min(1).max(20),
  name: z.string().min(2).max(100),
  active: z.boolean().optional(),
});
export const openShiftSchema = z.object({
  branchId: z.number().int().positive(),
  cashRegisterId: z.number().int().positive(),
  openingAmount: z.number().nonnegative(),
});
export const cashMovementSchema = z.object({
  branchId: z.number().int().positive(),
  shiftId: z.number().int().positive(),
  type: z.enum(['INGRESO', 'EGRESO']),
  concept: z.string().min(3).max(200),
  amount: z.number().positive(),
});
export const closeShiftSchema = z.object({
  branchId: z.number().int().positive(),
  shiftId: z.number().int().positive(),
  countedAmount: z.number().nonnegative(),
});
export type CashRegisterInput = z.infer<typeof cashRegisterSchema>;
export type OpenShiftInput = z.infer<typeof openShiftSchema>;
export type CashMovementInput = z.infer<typeof cashMovementSchema>;
export type CloseShiftInput = z.infer<typeof closeShiftSchema>;
