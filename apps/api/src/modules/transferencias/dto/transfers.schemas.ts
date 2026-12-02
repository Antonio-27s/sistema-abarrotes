import { z } from 'zod';
const item = z.object({ productId: z.number().int().positive(), quantity: z.number().positive() });
export const createTransferSchema = z
  .object({
    branchId: z.number().int().positive(),
    sourceWarehouseId: z.number().int().positive(),
    targetWarehouseId: z.number().int().positive(),
    observation: z.string().max(300).optional(),
    expectedDeliveryDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    items: z.array(item).min(1),
  })
  .refine((x) => x.sourceWarehouseId !== x.targetWarehouseId, {
    message: 'Los almacenes deben ser distintos',
  });
export const receiveTransferSchema = z.object({
  branchId: z.number().int().positive(),
  observation: z.string().max(300).optional(),
  items: z
    .array(
      z
        .object({
          detailId: z.number().int().positive(),
          quantity: z.number().positive(),
          condition: z.enum(['CONFORME', 'FALTANTE', 'DANADO']).default('CONFORME'),
          reason: z.string().max(300).optional(),
        })
        .superRefine((x, c) => {
          if (x.condition !== 'CONFORME' && (!x.reason || x.reason.trim().length < 5))
            c.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['reason'],
              message: 'El motivo de la incidencia debe tener al menos 5 caracteres',
            });
        }),
    )
    .min(1),
});
export const cancelTransferSchema = z.object({
  branchId: z.number().int().positive(),
  reason: z.string().min(5).max(300),
});
export type CreateTransferInput = z.infer<typeof createTransferSchema>;
export type ReceiveTransferInput = z.infer<typeof receiveTransferSchema>;
