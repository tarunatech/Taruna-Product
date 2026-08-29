import { Request, Response } from 'express';
import { OpportunityService } from '../services/opportunity.service';
import { ApiResponse } from '../../../../common/responses/apiResponse';
import { asyncHandler } from '../../../../common/utils/asyncHandler';

export class OpportunityController {
  constructor(private service: OpportunityService = new OpportunityService()) {}

  // GET /api/v1/crm/opportunities
  getAll = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getAll(organizationId, req.query as any);
    return ApiResponse.success(res, result, 'Opportunities retrieved successfully');
  });

  // GET /api/v1/crm/opportunities/:id
  getById = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getById(organizationId, req.params.id);
    return ApiResponse.success(res, result, 'Opportunity retrieved successfully');
  });

  // POST /api/v1/crm/opportunities
  create = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const result = await this.service.create(organizationId, userId, req.body);
    return ApiResponse.created(res, result, 'Opportunity created successfully');
  });

  // PUT /api/v1/crm/opportunities/:id
  update = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.update(organizationId, req.params.id, req.body);
    return ApiResponse.success(res, result, 'Opportunity updated successfully');
  });

  // DELETE /api/v1/crm/opportunities/:id
  delete = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    await this.service.delete(organizationId, req.params.id);
    return ApiResponse.success(res, null, 'Opportunity deleted successfully');
  });
}
