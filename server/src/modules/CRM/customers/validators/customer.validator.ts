import { z } from 'zod';
import { customerStatusEnum } from '../../../../database/schema/customers';

export const createCRMCustomerSchema = z.object({
  customerCode: z.string().trim().optional(),
  name: z.string().trim().min(1, 'Customer name is required'),
  email: z.string().email('Invalid email address'),
  phone: z.string().trim().optional(),
  address: z.string().trim().optional(),
  city: z.string().trim().optional(),
  state: z.string().trim().optional(),
  country: z.string().trim().optional(),
  postalCode: z.string().trim().optional(),
  taxNumber: z.string().trim().optional(),
  status: z.enum(customerStatusEnum).optional(),
});

export const updateCRMCustomerSchema = createCRMCustomerSchema.partial();

export const crmCustomerQuerySchema = z.object({
  search: z.string().optional(),
  status: z.enum(customerStatusEnum).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const crmCustomerIdParamSchema = z.object({
  id: z.string().uuid('Invalid customer ID'),
});
