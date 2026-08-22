import { z } from 'zod';
import { leadStatusEnum, leadSourceEnum } from '../../../../database/schema/leads';

export const createLeadSchema = z.object({
  leadNumber: z.string().trim().optional(),
  title: z.string().trim().min(1, 'Lead title is required'),
  firstName: z.string().trim().min(1, 'First name is required'),
  lastName: z.string().trim().optional(),
  companyName: z.string().trim().optional(),
  email: z.string().email('Invalid email format').optional().or(z.literal('')),
  phone: z.string().trim().optional(),
  source: z.enum(leadSourceEnum).optional(),
  status: z.enum(leadStatusEnum).optional(),
  assignedToId: z.string().uuid().optional(),
  estimatedValue: z.number().min(0).optional(),
  currency: z.string().trim().optional(),
  description: z.string().trim().optional(),
  requirementDetails: z.string().trim().optional(),
  expectedCloseDate: z.string().datetime().optional().or(z.literal('')),
});

export const updateLeadSchema = createLeadSchema.partial();

export const assignLeadSchema = z.object({
  assignedToId: z.string().uuid('Invalid user ID'),
});

export const convertLeadSchema = z.object({
  createCustomer: z.boolean().optional(),
  customerName: z.string().trim().optional(),
  createContact: z.boolean().optional(),
  contactName: z.string().trim().optional(),
  createOpportunity: z.boolean().optional(),
  opportunityName: z.string().trim().optional(),
  opportunityValue: z.number().min(0).optional(),
});

export const leadQuerySchema = z.object({
  search: z.string().optional(),
  status: z.enum(leadStatusEnum).optional(),
  source: z.enum(leadSourceEnum).optional(),
  assignedToId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const leadIdParamSchema = z.object({
  id: z.string().uuid('Invalid lead ID'),
});
