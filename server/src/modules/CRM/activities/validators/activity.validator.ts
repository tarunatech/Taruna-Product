import { z } from 'zod';
import { activityTypeEnum } from '../../../../database/schema/activities';

export const createActivitySchema = z.object({
  type: z.enum(activityTypeEnum),
  subject: z.string().trim().min(1, 'Activity subject is required'),
  description: z.string().trim().optional(),
  leadId: z.string().uuid().optional(),
  opportunityId: z.string().uuid().optional(),
  customerId: z.string().uuid().optional(),
  contactId: z.string().uuid().optional(),
  activityDate: z.string().datetime().optional(),
});

export const updateActivitySchema = z.object({
  type: z.enum(activityTypeEnum).optional(),
  subject: z.string().trim().min(1).optional(),
  description: z.string().trim().optional(),
  activityDate: z.string().datetime().optional(),
});

export const activityQuerySchema = z.object({
  search: z.string().optional(),
  type: z.enum(activityTypeEnum).optional(),
  leadId: z.string().uuid().optional(),
  opportunityId: z.string().uuid().optional(),
  customerId: z.string().uuid().optional(),
  performedById: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const activityIdParamSchema = z.object({
  id: z.string().uuid('Invalid activity ID'),
});
