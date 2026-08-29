import { Request, Response } from 'express';
import { PaymentService } from '../services/payment.service';
import { ApiResponse } from '../../../../common/responses/apiResponse';
import { asyncHandler } from '../../../../common/utils/asyncHandler';

export class PaymentController {
  constructor(private service: PaymentService = new PaymentService()) {}

  // GET /api/v1/sales/payments
  getAll = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getAll(organizationId, req.query as any);
    return ApiResponse.success(res, result, 'Payments retrieved successfully');
  });

  // GET /api/v1/sales/payments/invoice/:invoiceId
  getByInvoice = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getByInvoice(
      organizationId,
      req.params.invoiceId
    );
    return ApiResponse.success(
      res,
      result,
      'Invoice payments retrieved successfully'
    );
  });

  // GET /api/v1/sales/payments/:id
  getById = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getById(organizationId, req.params.id);
    return ApiResponse.success(res, result, 'Payment retrieved successfully');
  });

  // POST /api/v1/sales/payments
  create = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const result = await this.service.create(organizationId, req.body, userId);
    return ApiResponse.created(res, result, 'Payment recorded successfully');
  });

  // PATCH /api/v1/sales/payments/:id/status
  voidOrRefund = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.voidOrRefund(
      organizationId,
      req.params.id,
      req.body
    );
    return ApiResponse.success(res, result, `Payment ${req.body.status.toLowerCase()} successfully`);
  });

  // DELETE /api/v1/sales/payments/:id
  delete = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    await this.service.delete(organizationId, req.params.id);
    return ApiResponse.success(res, null, 'Payment record deleted successfully');
  });
}
