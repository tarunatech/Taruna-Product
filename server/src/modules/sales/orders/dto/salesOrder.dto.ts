import { z } from 'zod';
import { createSalesOrderSchema, updateSalesOrderSchema, salesOrderQuerySchema } from '../validators/salesOrder.validator';

export type CreateSalesOrderDto = z.infer<typeof createSalesOrderSchema>;
export type UpdateSalesOrderDto = z.infer<typeof updateSalesOrderSchema>;
export type SalesOrderQueryDto = z.infer<typeof salesOrderQuerySchema>;

export interface SalesOrderResponseDto {
  id: string;
  orderNumber: string;
  customerId: string;
  quotationId: string | null;
  status: string;
  totalAmount: number;
  deliveryDate: Date | null;
  notes: string | null;
  createdById: string | null;
  createdAt: Date;
  updatedAt: Date;
}
