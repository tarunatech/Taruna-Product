import { z } from 'zod';

export const createOrganizationSchema = z.object({
  name: z.string().min(2, 'Organization name must be at least 2 characters').max(100).trim(),
  slug: z
    .string()
    .min(2, 'Slug must be at least 2 characters')
    .max(50)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must consist of lowercase alphanumeric characters and hyphens')
    .optional(),
  currency: z.string().length(3, 'Currency must be a 3-letter ISO code').default('USD').optional(),
  timezone: z.string().min(2).max(50).default('UTC').optional(),
});

export const updateOrganizationSchema = z.object({
  name: z.string().min(2).max(100).trim().optional(),
  currency: z.string().length(3).optional(),
  timezone: z.string().min(2).max(50).optional(),
});

export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;
export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>;
