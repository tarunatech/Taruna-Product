import { z } from 'zod';

export const createOrganizationFormSchema = z.object({
  name: z.string().min(2, 'Organization name must be at least 2 characters').max(100).trim(),
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase alphanumeric with hyphens')
    .max(50)
    .optional()
    .or(z.literal('')),
  currency: z.string().length(3, 'Currency must be a 3-letter ISO code').default('USD'),
  timezone: z.string().min(2, 'Timezone is required').max(50).default('UTC'),
});

export const createRoleFormSchema = z.object({
  name: z.string().min(2, 'Role name must be at least 2 characters').max(100).trim(),
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase alphanumeric with hyphens')
    .max(50)
    .optional()
    .or(z.literal('')),
  description: z.string().max(255).optional().or(z.literal('')),
});

export const updateRoleFormSchema = z.object({
  name: z.string().min(2, 'Role name must be at least 2 characters').max(100).trim(),
  description: z.string().max(255).optional().or(z.literal('')),
});

export const assignMemberRoleFormSchema = z.object({
  roleId: z.string().uuid('Please select a valid role'),
});

export const settingFormSchema = z.object({
  module: z.string().min(1, 'Module is required').max(50).trim(),
  key: z.string().min(1, 'Setting key is required').max(100).trim(),
  rawValue: z.string().min(1, 'Value is required'),
});
