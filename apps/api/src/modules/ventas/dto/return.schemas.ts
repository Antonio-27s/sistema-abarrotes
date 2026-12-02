import { z } from 'zod';
const item = z.object({ saleDetailId: z.number().int().positive(), quantity: z.number().positive() });
const refund = z.object({
  paymentMethodId: z.number().int().positive(),
  cashShiftId: z.number().int().positive(),
  amount: z.number().positive(),
  reference: z.string().max(100).optional(),
});
export const registerReturnSchema = z.object({
  reason: z.string().min(5).max(300),
  series: z.string().min(1).max(4),
  items: z.array(item).min(1),
  refunds: z.array(refund).min(1),
});
export type RegisterReturnInput = z.infer<typeof registerReturnSchema>;
