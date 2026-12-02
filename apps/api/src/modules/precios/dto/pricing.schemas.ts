import { z } from 'zod';
export const presentationSchema = z.object({
  id: z.number().int().positive().optional(),
  productId: z.number().int().positive(),
  code: z.string().min(1).max(30),
  name: z.string().min(2).max(100),
  barcode: z.string().max(50).optional(),
  unitCode: z.string().min(2).max(3),
  conversionFactor: z.number().positive(),
  salePrice: z.number().nonnegative().nullable().optional(),
  active: z.boolean().optional(),
});
const item = z.object({
  productId: z.number().int().positive(),
  presentationId: z.number().int().positive().nullable(),
  price: z.number().nonnegative(),
});
export const priceListSchema = z.object({
  id: z.number().int().positive().optional(),
  branchId: z.number().int().positive(),
  code: z.string().min(1).max(30),
  name: z.string().min(2).max(100),
  isDefault: z.boolean().default(false),
  active: z.boolean().optional(),
  items: z.array(item).default([]),
});
export type PresentationInput = z.infer<typeof presentationSchema>;
export type PriceListInput = z.infer<typeof priceListSchema>;
