import { Request, Response } from 'express';
import { InvoiceService } from '../services/invoice.service';
import { ApiResponse } from '../../../../common/responses/apiResponse';
import { asyncHandler } from '../../../../common/utils/asyncHandler';

export class InvoiceController {
  constructor(private service: InvoiceService = new InvoiceService()) {}

  // GET /api/v1/sales/invoices
  getAll = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getAll(organizationId, req.query as any);
    return ApiResponse.success(res, result, 'Invoices retrieved successfully');
  });

  // GET /api/v1/sales/invoices/:id
  getById = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getById(organizationId, req.params.id);
    return ApiResponse.success(res, result, 'Invoice retrieved successfully');
  });

  // POST /api/v1/sales/invoices/from-sales-order
  createFromSalesOrder = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const result = await this.service.createFromSalesOrder(organizationId, req.body, userId);
    return ApiResponse.created(res, result, 'Invoice generated from sales order successfully');
  });

  // POST /api/v1/sales/invoices
  create = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const result = await this.service.create(organizationId, req.body, userId);
    return ApiResponse.created(res, result, 'Invoice created successfully');
  });

  // PUT /api/v1/sales/invoices/:id
  update = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.update(organizationId, req.params.id, req.body);
    return ApiResponse.success(res, result, 'Invoice updated successfully');
  });

  // PATCH /api/v1/sales/invoices/:id/status
  updateStatus = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.updateStatus(
      organizationId,
      req.params.id,
      req.body.status
    );
    return ApiResponse.success(res, result, 'Invoice status updated successfully');
  });

  // PATCH /api/v1/sales/invoices/:id/payment
  recordPayment = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.recordPayment(
      organizationId,
      req.params.id,
      req.body
    );
    return ApiResponse.success(res, result, 'Payment recorded successfully');
  });

  // DELETE /api/v1/sales/invoices/:id
  delete = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    await this.service.delete(organizationId, req.params.id);
    return ApiResponse.success(res, null, 'Invoice deleted successfully');
  });
}
