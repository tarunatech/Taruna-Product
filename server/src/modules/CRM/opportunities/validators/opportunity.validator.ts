import { z } from 'zod';
import { opportunityStageEnum } from '../../../../database/schema/opportunities';

export const createOpportunitySchema = z.object({
  opportunityNumber: z.string().trim().optional(),
  name: z.string().trim().min(1, 'Opportunity name is required'),
  leadId: z.string().uuid().optional(),
  customerId: z.string().uuid().optional(),
  contactId: z.string().uuid().optional(),
  stage: z.enum(opportunityStageEnum).optional(),
  assignedToId: z.string().uuid().optional(),
  expectedValue: z.number().min(0).optional(),
  probability: z.number().min(0).max(100).optional(),
  currency: z.string().trim().optional(),
  expectedCloseDate: z.string().datetime().optional().or(z.literal('')),
  description: z.string().trim().optional(),
});

export const updateOpportunitySchema = createOpportunitySchema.partial();

export const opportunityQuerySchema = z.object({
  search: z.string().optional(),
  stage: z.enum(opportunityStageEnum).optional(),
  leadId: z.string().uuid().optional(),
  customerId: z.string().uuid().optional(),
  assignedToId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const opportunityIdParamSchema = z.object({
  id: z.string().uuid('Invalid opportunity ID'),
});
