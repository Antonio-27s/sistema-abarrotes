import { z } from 'zod';
export const lotsQuerySchema = z.object({
  branchId: z.coerce.number().int().positive(),
  warehouseId: z.coerce.number().int().positive().optional(),
  status: z.enum(['', 'VIGENTE', 'POR_VENCER', 'VENCIDO']).optional().default(''),
  q: z.string().max(100).optional().default(''),
});
export const wasteSchema = z.object({
  branchId: z.number().int().positive(),
  warehouseId: z.number().int().positive(),
  lotId: z.number().int().positive(),
  quantity: z.number().positive(),
  reason: z.string().min(5).max(300),
});
export const fefoSchema = z.object({
  warehouseId: z.coerce.number().int().positive(),
  productId: z.coerce.number().int().positive(),
  quantity: z.coerce.number().positive(),
});
export type LotsQuery = z.infer<typeof lotsQuerySchema>;
export type WasteInput = z.infer<typeof wasteSchema>;
