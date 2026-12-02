import { z } from 'zod';
const optionalDate = z
  .union([z.literal(''), z.string().date()])
  .optional()
  .default('');
export const salesHistoryQuerySchema = z.object({
  branchId: z.coerce.number().int().positive(),
  from: optionalDate,
  to: optionalDate,
  q: z.string().max(100).optional().default(''),
  status: z.enum(['', 'EMITIDA', 'DEVUELTA_PARCIAL', 'DEVUELTA_TOTAL', 'ANULADA']).optional().default(''),
});
export const cancelSaleSchema = z.object({ reason: z.string().min(5).max(300) });
