import { z } from 'zod';
import {
  createSupplierSchema,
  updateSupplierSchema,
  supplierQuerySchema,
} from '../validators/supplier.validator';

// Inferred request types from Zod schemas
export type CreateSupplierDto = z.infer<typeof createSupplierSchema>;
export type UpdateSupplierDto = z.infer<typeof updateSupplierSchema>;
export type SupplierQueryDto  = z.infer<typeof supplierQuerySchema>;

// Shape of the data returned from the API
export interface SupplierResponseDto {
  id: string;
  organizationId: string;
  supplierCode: string;
  name: string;
  email: string;
  phone: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  postalCode: string | null;
  taxNumber: string | null;
  bankDetails: string | null;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}
