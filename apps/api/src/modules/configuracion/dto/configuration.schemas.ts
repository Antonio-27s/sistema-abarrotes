import { z } from 'zod';
export const companySchema = z.object({
  id: z.number().int().positive().optional(),
  codigo: z.string().min(2).max(20),
  ruc: z.string().regex(/^\d{11}$/),
  razonSocial: z.string().min(2).max(200),
  nombreComercial: z.string().max(200).optional(),
  direccionFiscal: z.string().max(300).optional(),
  ubigeo: z
    .string()
    .regex(/^\d{6}$/)
    .optional(),
  telefono: z.string().max(30).optional(),
  email: z.string().email().optional(),
  porcentajeIgv: z.number().min(0).max(100).default(18),
  preciosIncluyenIgv: z.boolean().default(true),
});
export const branchSchema = z.object({
  id: z.number().int().positive().optional(),
  empresaId: z.number().int().positive(),
  codigo: z.string().min(1).max(10),
  nombre: z.string().min(2).max(120),
  direccion: z.string().max(300).optional(),
  ubigeo: z
    .string()
    .regex(/^\d{6}$/)
    .optional(),
  esPrincipal: z.boolean().default(false),
  activo: z.boolean().optional(),
});
export type CompanyInput = z.infer<typeof companySchema>;
export type BranchInput = z.infer<typeof branchSchema>;
