import { z } from 'zod';
import { createQuotationSchema, updateQuotationSchema, quotationQuerySchema } from '../validators/quotation.validator';

export type CreateQuotationDto = z.infer<typeof createQuotationSchema>;
export type UpdateQuotationDto = z.infer<typeof updateQuotationSchema>;
export type QuotationQueryDto = z.infer<typeof quotationQuerySchema>;

export interface QuotationResponseDto {
  id: string;
  quotationNumber: string;
  customerId: string;
  status: string;
  totalAmount: number;
  validUntil: Date | null;
  notes: string | null;
  createdById: string | null;
  createdAt: Date;
  updatedAt: Date;
}
