import { z } from 'zod';

export const supplierIdParamSchema = z.object({
  id: z.string().uuid('Invalid supplier ID'),
});

export const createSupplierSchema = z.object({
  supplierCode: z.string().min(2, 'Supplier code must be at least 2 characters').max(50),
  name: z.string().min(2, 'Name must be at least 2 characters').max(150),
  email: z.string().email('Invalid email address'),
  phone: z.string().max(20).optional(),
  address: z.string().max(255).optional(),
  city: z.string().max(100).optional(),
  state: z.string().max(100).optional(),
  country: z.string().max(100).optional(),
  postalCode: z.string().max(20).optional(),
  taxNumber: z.string().max(50).optional(),
  bankDetails: z.string().max(500).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'BLOCKED']).default('ACTIVE'),
});

export const updateSupplierSchema = createSupplierSchema.partial();

export const supplierQuerySchema = z.object({
  page: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 1)),
  limit: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 10)),
  search: z.string().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'BLOCKED']).optional(),
  city: z.string().optional(),
  country: z.string().optional(),
});
