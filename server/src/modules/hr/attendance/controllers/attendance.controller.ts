import { Request, Response } from 'express';
import { AttendanceService } from '../services/attendance.service';
import { ApiResponse } from '../../../../common/responses/apiResponse';
import { asyncHandler } from '../../../../common/utils/asyncHandler';

export class AttendanceController {
  constructor(private service: AttendanceService = new AttendanceService()) {}

  // GET /api/v1/hr/attendance
  getAll = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getAll(organizationId, req.query as any);
    return ApiResponse.success(res, result, 'Attendance records retrieved successfully');
  });

  // GET /api/v1/hr/attendance/:id
  getById = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getById(organizationId, req.params.id);
    return ApiResponse.success(res, result, 'Attendance record retrieved successfully');
  });

  // POST /api/v1/hr/attendance
  create = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.create(organizationId, req.body);
    return ApiResponse.created(res, result, 'Attendance record created successfully');
  });

  // PUT /api/v1/hr/attendance/:id
  update = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.update(organizationId, req.params.id, req.body);
    return ApiResponse.success(res, result, 'Attendance record updated successfully');
  });

  // DELETE /api/v1/hr/attendance/:id
  delete = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    await this.service.delete(organizationId, req.params.id);
    return ApiResponse.success(res, null, 'Attendance record deleted successfully');
  });
}
