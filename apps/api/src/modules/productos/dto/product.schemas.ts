import { z } from 'zod';
export const productSchema = z.object({
  id: z.number().int().positive().optional(),
  sku: z.string().min(1).max(40),
  codigoBarras: z.string().max(50).optional(),
  nombre: z.string().min(2).max(200),
  descripcion: z.string().optional(),
  categoriaId: z.number().int().positive().nullable().optional(),
  marcaId: z.number().int().positive().nullable().optional(),
  unidadMedidaCodigo: z.string().min(2).max(3),
  tipoAfectacionIgvCodigo: z.string().length(2),
  controlaStock: z.boolean(),
  controlaLote: z.boolean(),
  controlaVencimiento: z.boolean(),
  stockMinimo: z.number().nonnegative(),
  precioCompraReferencia: z.number().nonnegative(),
  precioVenta: z.number().nonnegative(),
  precioIncluyeIgv: z.boolean(),
  activo: z.boolean().optional(),
});
export const categorySchema = z.object({
  id: z.number().optional(),
  codigo: z.string().min(1),
  nombre: z.string().min(2),
  categoriaPadreId: z.number().nullable().optional(),
  activo: z.boolean().optional(),
});
export const brandSchema = z.object({
  id: z.number().optional(),
  codigo: z.string().min(1),
  nombre: z.string().min(2),
  activo: z.boolean().optional(),
});
export type ProductInput = z.infer<typeof productSchema>;
export type CategoryInput = z.infer<typeof categorySchema>;
export type BrandInput = z.infer<typeof brandSchema>;
