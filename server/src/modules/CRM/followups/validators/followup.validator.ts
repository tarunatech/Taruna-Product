import { z } from 'zod';
import { followupStatusEnum, followupPriorityEnum } from '../../../../database/schema/followups';

export const createFollowupSchema = z.object({
  title: z.string().trim().min(1, 'Follow-up title is required'),
  notes: z.string().trim().optional(),
  scheduledAt: z.string().datetime('Valid scheduled ISO timestamp required'),
  status: z.enum(followupStatusEnum).optional(),
  priority: z.enum(followupPriorityEnum).optional(),
  leadId: z.string().uuid().optional(),
  opportunityId: z.string().uuid().optional(),
  customerId: z.string().uuid().optional(),
  assignedToId: z.string().uuid().optional(),
});

export const updateFollowupSchema = createFollowupSchema.partial();

export const followupQuerySchema = z.object({
  search: z.string().optional(),
  status: z.enum(followupStatusEnum).optional(),
  priority: z.enum(followupPriorityEnum).optional(),
  leadId: z.string().uuid().optional(),
  opportunityId: z.string().uuid().optional(),
  customerId: z.string().uuid().optional(),
  assignedToId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const followupIdParamSchema = z.object({
  id: z.string().uuid('Invalid followup ID'),
});
