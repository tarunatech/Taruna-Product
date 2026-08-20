import { z } from 'zod';
import { createFeatureSchema, updateFeatureSchema, featureQuerySchema } from '../validators/feature.validator';

export type CreateFeatureDto = z.infer<typeof createFeatureSchema>;
export type UpdateFeatureDto = z.infer<typeof updateFeatureSchema>;
export type FeatureQueryDto = z.infer<typeof featureQuerySchema>;

export interface FeatureResponseDto {
  id: string;
  title: string;
  description: string;
  status: string;
  createdById: string | null;
  createdAt: Date;
  updatedAt: Date;
}
