import { z } from 'zod';

export const createFeatureSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters long').max(100),
  description: z.string().min(5, 'Description must be at least 5 characters long'),
  status: z.enum(['ACTIVE', 'INACTIVE', 'PENDING', 'ARCHIVED']).default('ACTIVE'),
});

export const updateFeatureSchema = createFeatureSchema.partial();

export type CreateFeatureFormData = z.infer<typeof createFeatureSchema>;
export type UpdateFeatureFormData = z.infer<typeof updateFeatureSchema>;
