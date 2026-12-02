import { z } from 'zod';

const saleItemSchema = z.object({
  productId: z.coerce.number().int().positive(),
  presentationId: z.coerce.number().int().positive().nullable().optional(),
  quantity: z.coerce.number().positive(),
  conversionFactor: z.coerce.number().positive().default(1),
  unitPrice: z.coerce.number().nonnegative(),
  discount: z.coerce.number().nonnegative().default(0),
});

const paymentSchema = z.object({
  paymentMethodId: z.coerce.number().int().positive(),
  amount: z.coerce.number().positive(),
  reference: z.string().max(100).optional(),
  financialInstitution: z.string().max(100).optional(),
  lastFourDigits: z
    .string()
    .regex(/^\d{4}$/)
    .optional(),
});

export const registerSaleSchema = z.object({
  branchId: z.coerce.number().int().positive(),
  warehouseId: z.coerce.number().int().positive(),
  priceListId: z.coerce.number().int().positive().nullable().optional(),
  cashShiftId: z.coerce.number().int().positive(),
  customerId: z.coerce.number().int().positive().nullable().optional(),
  voucherType: z.enum(['01', '03', 'NV']),
  series: z.string().regex(/^[A-Z0-9]{1,4}$/),
  items: z.array(saleItemSchema).min(1),
  payments: z.array(paymentSchema).default([]),
});
export type RegisterSaleInput = z.infer<typeof registerSaleSchema>;
export interface RegisteredSale {
  id: string;
  voucherNumber: string;
}
