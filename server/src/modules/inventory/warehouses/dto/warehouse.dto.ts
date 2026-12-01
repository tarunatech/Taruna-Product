import { z } from 'zod';
import {
  createWarehouseSchema,
  updateWarehouseSchema,
  warehouseQuerySchema,
} from '../validators/warehouse.validator';

export type CreateWarehouseDto = z.infer<typeof createWarehouseSchema>;
export type UpdateWarehouseDto = z.infer<typeof updateWarehouseSchema>;
export type WarehouseQueryDto = z.infer<typeof warehouseQuerySchema>;

export interface WarehouseResponseDto {
  id: string;
  organizationId: string;
  code: string;
  name: string;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  postalCode: string | null;
  isDefault: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
