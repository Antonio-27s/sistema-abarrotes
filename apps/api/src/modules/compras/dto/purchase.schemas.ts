import { z } from 'zod';
const detail = z.object({
  productId: z.number().int().positive(),
  quantity: z.number().positive(),
  unitCost: z.number().nonnegative(),
  discount: z.number().nonnegative().default(0),
  lotNumber: z.string().max(60).optional(),
  manufactureDate: z.string().date().optional(),
  expirationDate: z.string().date().optional(),
});
const payment = z.object({
  paymentMethodId: z.number().int().positive(),
  amount: z.number().positive(),
  reference: z.string().max(100).optional(),
});
export const registerPurchaseSchema = z.object({
  branchId: z.number().int().positive(),
  warehouseId: z.number().int().positive(),
  supplierId: z.number().int().positive(),
  voucherType: z.string().min(1).max(4),
  series: z.string().min(1).max(10),
  number: z.string().min(1).max(20),
  issueDate: z.string().date(),
  details: z.array(detail).min(1),
  payments: z.array(payment).default([]),
});
export const cancelPurchaseSchema = z.object({ reason: z.string().min(5).max(300) });
export type RegisterPurchaseInput = z.infer<typeof registerPurchaseSchema>;
