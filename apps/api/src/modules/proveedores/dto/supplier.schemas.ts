import { z } from 'zod';
export const saveSupplierSchema = z.object({
  id: z.number().int().positive().optional(),
  codigo: z.string().min(1).max(30),
  tipoDocumentoCodigo: z.string().min(1).max(2).default('6'),
  numeroDocumento: z.string().min(8).max(20),
  razonSocial: z.string().min(2).max(200),
  nombreComercial: z.string().max(200).optional(),
  direccion: z.string().max(300).optional(),
  ubigeo: z
    .string()
    .regex(/^\d{6}$/)
    .optional(),
  telefono: z.string().max(30).optional(),
  email: z.string().email().optional(),
  contacto: z.string().max(160).optional(),
  telefonoContacto: z.string().max(30).optional(),
  diasCredito: z.number().int().min(0).max(365).default(0),
  activo: z.boolean().optional(),
});
export type SaveSupplierInput = z.infer<typeof saveSupplierSchema>;
