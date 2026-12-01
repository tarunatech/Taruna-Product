import { z } from 'zod';
import {
  createProductSchema,
  updateProductSchema,
  productQuerySchema,
} from '../validators/product.validator';
import { CategoryResponseDto } from '../../categories/dto/category.dto';

export type CreateProductDto = z.infer<typeof createProductSchema>;
export type UpdateProductDto = z.infer<typeof updateProductSchema>;
export type ProductQueryDto = z.infer<typeof productQuerySchema>;

export interface ProductResponseDto {
  id: string;
  organizationId: string;
  sku: string;
  name: string;
  description: string | null;
  categoryId: string | null;
  category?: CategoryResponseDto | null;
  unitOfMeasure: string;
  costPrice: number;
  sellingPrice: number;
  currency: string;
  taxRate: number;
  reorderLevel: number;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  stockSummary?: {
    totalOnHand: number;
    totalReserved: number;
    totalAvailable: number;
  };
}
