import { z } from 'zod';

export const createRoleSchema = z.object({
  name: z.string().min(2, 'Role name must be at least 2 characters').max(100).trim(),
  slug: z
    .string()
    .min(2, 'Role slug must be at least 2 characters')
    .max(50)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must consist of lowercase alphanumeric characters and hyphens')
    .optional(),
  description: z.string().max(255).optional(),
  permissions: z.array(z.string()).optional(),
});

export const updateRoleSchema = z.object({
  name: z.string().min(2).max(100).trim().optional(),
  description: z.string().max(255).optional(),
});

export const setRolePermissionsSchema = z.object({
  permissions: z.array(z.string().min(1)),
});

export const assignMemberRoleSchema = z.object({
  roleId: z.string().uuid('Invalid role UUID'),
});

export type CreateRoleInput = z.infer<typeof createRoleSchema>;
export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;
export type SetRolePermissionsInput = z.infer<typeof setRolePermissionsSchema>;
export type AssignMemberRoleInput = z.infer<typeof assignMemberRoleSchema>;
