import { z } from 'zod';

export const leadStatusList = ['NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL', 'WON', 'LOST'] as const;
export const leadSourceList = [
  'WEBSITE',
  'WHATSAPP',
  'REFERRAL',
  'FACEBOOK',
  'INSTAGRAM',
  'GOOGLE_ADS',
  'EMAIL',
  'COLD_CALL',
  'EXHIBITION',
  'OTHER',
] as const;

export const createLeadSchema = z.object({
  title: z.string().min(2, 'Title must be at least 2 characters').max(150),
  firstName: z.string().min(1, 'First name is required').max(100),
  lastName: z.string().max(100).optional(),
  companyName: z.string().max(150).optional(),
  email: z.string().email('Invalid email address').optional().or(z.literal('')),
  phone: z.string().max(30).optional(),
  source: z.enum(leadSourceList).default('WEBSITE'),
  status: z.enum(leadStatusList).default('NEW'),
  estimatedValue: z.number().min(0, 'Estimated value must be non-negative').default(0),
  currency: z.string().default('USD'),
  description: z.string().max(2000).optional(),
  requirementDetails: z.string().max(3000).optional(),
  expectedCloseDate: z.string().optional(),
});

export const updateLeadSchema = createLeadSchema.partial();

export const convertLeadSchema = z.object({
  createCustomer: z.boolean().default(true),
  customerName: z.string().min(1, 'Customer name is required').optional(),
  createContact: z.boolean().default(true),
  contactName: z.string().min(1, 'Contact name is required').optional(),
  createOpportunity: z.boolean().default(true),
  opportunityName: z.string().min(1, 'Opportunity name is required').optional(),
  opportunityValue: z.number().min(0).optional(),
});

export const opportunityStageList = [
  'QUALIFICATION',
  'PROPOSAL',
  'NEGOTIATION',
  'CLOSED_WON',
  'CLOSED_LOST',
] as const;

export const createOpportunitySchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(200),
  stage: z.enum(opportunityStageList).default('QUALIFICATION'),
  expectedValue: z.number().min(0, 'Value must be positive').default(0),
  probability: z.number().min(0).max(100, 'Probability must be 0-100').default(20),
  currency: z.string().default('USD'),
  expectedCloseDate: z.string().optional(),
  description: z.string().max(2000).optional(),
  customerId: z.string().uuid('Select a valid customer').optional().or(z.literal('')),
  leadId: z.string().uuid().optional().or(z.literal('')),
});

export const updateOpportunitySchema = createOpportunitySchema.partial();

export const createContactSchema = z.object({
  customerId: z.string().min(1, 'Customer is required'),
  name: z.string().min(2, 'Name must be at least 2 characters').max(120),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  phone: z.string().max(30).optional(),
  roleTitle: z.string().max(100).optional(),
  department: z.string().max(100).optional(),
  isPrimary: z.boolean().default(false),
  notes: z.string().max(1000).optional(),
});

export const updateContactSchema = createContactSchema.partial();

export const activityTypeList = [
  'CALL',
  'MEETING',
  'EMAIL',
  'WHATSAPP',
  'NOTE',
  'DEMO',
  'SITE_VISIT',
] as const;

export const createActivitySchema = z.object({
  type: z.enum(activityTypeList).default('NOTE'),
  subject: z.string().min(2, 'Subject must be at least 2 characters').max(250),
  description: z.string().max(3000).optional(),
  leadId: z.string().uuid().optional().or(z.literal('')),
  opportunityId: z.string().uuid().optional().or(z.literal('')),
  customerId: z.string().uuid().optional().or(z.literal('')),
  activityDate: z.string().optional(),
});

export const updateActivitySchema = createActivitySchema.partial();

export const followupPriorityList = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const;

export const createFollowupSchema = z.object({
  title: z.string().min(2, 'Title must be at least 2 characters').max(200),
  scheduledAt: z.string().min(1, 'Scheduled date and time are required'),
  priority: z.enum(followupPriorityList).default('MEDIUM'),
  notes: z.string().max(2000).optional(),
  leadId: z.string().uuid().optional().or(z.literal('')),
  opportunityId: z.string().uuid().optional().or(z.literal('')),
  customerId: z.string().uuid().optional().or(z.literal('')),
});

export const updateFollowupSchema = createFollowupSchema.partial().extend({
  status: z.enum(['PENDING', 'COMPLETED', 'CANCELLED']).optional(),
});
