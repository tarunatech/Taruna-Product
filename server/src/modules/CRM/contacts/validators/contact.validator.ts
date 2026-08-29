import { z } from 'zod';

export const createContactSchema = z.object({
  customerId: z.string().uuid('Invalid customer ID'),
  name: z.string().trim().min(1, 'Contact name is required'),
  email: z.string().email('Invalid email address').optional().or(z.literal('')),
  phone: z.string().trim().optional(),
  roleTitle: z.string().trim().optional(),
  department: z.string().trim().optional(),
  isPrimary: z.boolean().optional(),
  notes: z.string().trim().optional(),
});

export const updateContactSchema = createContactSchema.omit({ customerId: true }).partial();

export const contactQuerySchema = z.object({
  search: z.string().optional(),
  customerId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const contactIdParamSchema = z.object({
  id: z.string().uuid('Invalid contact ID'),
});
