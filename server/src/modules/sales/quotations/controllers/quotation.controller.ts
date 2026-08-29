import { Request, Response } from 'express';
import { QuotationService } from '../services/quotation.service';
import { ApiResponse } from '../../../../common/responses/apiResponse';
import { asyncHandler } from '../../../../common/utils/asyncHandler';

export class QuotationController {
  constructor(private service: QuotationService = new QuotationService()) {}

  // GET /api/v1/sales/quotations
  getAll = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getAll(organizationId, req.query as any);
    return ApiResponse.success(res, result, 'Quotations retrieved successfully');
  });

  // GET /api/v1/sales/quotations/:id
  getById = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getById(organizationId, req.params.id);
    return ApiResponse.success(res, result, 'Quotation retrieved successfully');
  });

  // POST /api/v1/sales/quotations
  create = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const result = await this.service.create(organizationId, req.body, userId);
    return ApiResponse.created(res, result, 'Quotation created successfully');
  });

  // PUT /api/v1/sales/quotations/:id
  update = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.update(organizationId, req.params.id, req.body);
    return ApiResponse.success(res, result, 'Quotation updated successfully');
  });

  // PATCH /api/v1/sales/quotations/:id/status
  updateStatus = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.updateStatus(
      organizationId,
      req.params.id,
      req.body.status
    );
    return ApiResponse.success(res, result, 'Quotation status updated successfully');
  });

  // DELETE /api/v1/sales/quotations/:id
  delete = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    await this.service.delete(organizationId, req.params.id);
    return ApiResponse.success(res, null, 'Quotation deleted successfully');
  });
}
