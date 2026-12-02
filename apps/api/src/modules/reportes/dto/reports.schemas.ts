import { z } from 'zod';
const date = z.union([z.literal(''), z.string().date()]);
export const reportQuerySchema = z
  .object({
    branchId: z.coerce.number().int().positive(),
    from: date.optional().default(''),
    to: date.optional().default(''),
  })
  .superRefine((x, ctx) => {
    if (x.from && x.to && x.from > x.to)
      ctx.addIssue({ code: 'custom', path: ['to'], message: 'La fecha final debe ser posterior' });
  });
export type ReportQuery = z.infer<typeof reportQuerySchema>;
