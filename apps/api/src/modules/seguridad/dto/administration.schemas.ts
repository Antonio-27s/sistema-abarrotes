import { z } from 'zod';
export const userSchema = z.object({
  username: z.string().min(3).max(60),
  email: z.string().email(),
  nombre: z.string().min(2).max(160),
  password: z.string().min(12).max(200),
  rolId: z.number().int().positive(),
  sucursalId: z.number().int().positive(),
});
export const roleSchema = z.object({
  id: z.number().int().positive().optional(),
  codigo: z.string().min(2).max(40),
  nombre: z.string().min(2).max(100),
  activo: z.boolean().optional(),
  permisos: z.array(z.number().int().positive()).default([]),
});
export const statusSchema = z.object({ activo: z.boolean() });
export const assignmentSchema = z.object({
  rolId: z.number().int().positive(),
  sucursalId: z.number().int().positive(),
  asignar: z.boolean(),
});
export type UserInput = z.infer<typeof userSchema>;
export type RoleInput = z.infer<typeof roleSchema>;
export type AssignmentInput = z.infer<typeof assignmentSchema>;
