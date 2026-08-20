import { z } from 'zod';
import {
  createCustomerSchema,
  updateCustomerSchema,
  customerQuerySchema,
} from '../validators/customer.validator';

// Inferred request types from Zod schemas
export type CreateCustomerDto = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerDto = z.infer<typeof updateCustomerSchema>;
export type CustomerQueryDto  = z.infer<typeof customerQuerySchema>;

// Shape of the data returned from the API
export interface CustomerResponseDto {
  id: string;
  organizationId: string | null;
  customerCode: string;
  name: string;
  email: string;
  phone: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  postalCode: string | null;
  taxNumber: string | null;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}
