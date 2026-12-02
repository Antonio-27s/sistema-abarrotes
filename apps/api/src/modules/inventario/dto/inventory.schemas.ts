import { z } from 'zod';
export const warehouseSchema = z.object({
  id: z.number().optional(),
  branchId: z.number().int().positive(),
  codigo: z.string().min(1),
  nombre: z.string().min(2),
  activo: z.boolean().optional(),
});
export const adjustmentSchema = z.object({
  branchId: z.number(),
  warehouseId: z.number(),
  productId: z.number(),
  nature: z.enum(['E', 'S']),
  quantity: z.number().positive(),
  cost: z.number().nonnegative().default(0),
  reason: z.string().min(5),
});
export const transferSchema = z.object({
  branchId: z.number(),
  sourceWarehouseId: z.number(),
  targetWarehouseId: z.number(),
  productId: z.number(),
  quantity: z.number().positive(),
});
export type WarehouseInput = z.infer<typeof warehouseSchema>;
export type AdjustmentInput = z.infer<typeof adjustmentSchema>;
export type TransferInput = z.infer<typeof transferSchema>;
