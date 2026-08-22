import { Request, Response } from 'express';
import { LeadService } from '../services/lead.service';
import { ApiResponse } from '../../../../common/responses/apiResponse';
import { asyncHandler } from '../../../../common/utils/asyncHandler';

export class LeadController {
  constructor(private service: LeadService = new LeadService()) {}

  // GET /api/v1/crm/leads
  getAll = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getAll(organizationId, req.query as any);
    return ApiResponse.success(res, result, 'Leads retrieved successfully');
  });

  // GET /api/v1/crm/leads/:id
  getById = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getById(organizationId, req.params.id);
    return ApiResponse.success(res, result, 'Lead retrieved successfully');
  });

  // POST /api/v1/crm/leads
  create = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const result = await this.service.create(organizationId, userId, req.body);
    return ApiResponse.created(res, result, 'Lead created successfully');
  });

  // PUT /api/v1/crm/leads/:id
  update = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.update(organizationId, req.params.id, req.body);
    return ApiResponse.success(res, result, 'Lead updated successfully');
  });

  // POST /api/v1/crm/leads/:id/assign
  assign = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const { assignedToId } = req.body;
    const result = await this.service.assign(organizationId, req.params.id, assignedToId);
    return ApiResponse.success(res, result, 'Lead assigned successfully');
  });

  // POST /api/v1/crm/leads/:id/convert
  convert = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const result = await this.service.convert(organizationId, req.params.id, userId, req.body);
    return ApiResponse.success(res, result, 'Lead converted successfully');
  });

  // DELETE /api/v1/crm/leads/:id
  delete = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    await this.service.delete(organizationId, req.params.id);
    return ApiResponse.success(res, null, 'Lead deleted successfully');
  });
}
