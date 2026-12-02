import { z } from 'zod';
export const customerSchema = z
  .object({
    code: z.string().min(1).max(30),
    documentType: z.enum(['0', '1', '4', '6', '7']),
    documentNumber: z.string().max(20).optional(),
    firstNames: z.string().max(100).optional(),
    lastName: z.string().max(80).optional(),
    secondLastName: z.string().max(80).optional(),
    businessName: z.string().max(200).optional(),
    address: z.string().max(300).optional(),
    phone: z.string().max(30).optional(),
    email: z.string().email().optional(),
  })
  .superRefine((x, ctx) => {
    if (x.documentType === '6' && !x.businessName)
      ctx.addIssue({ code: 'custom', path: ['businessName'], message: 'Razón social obligatoria' });
    if (x.documentType !== '6' && x.documentType !== '0' && !x.firstNames)
      ctx.addIssue({ code: 'custom', path: ['firstNames'], message: 'Nombres obligatorios' });
  });
export type CustomerInput = z.infer<typeof customerSchema>;
