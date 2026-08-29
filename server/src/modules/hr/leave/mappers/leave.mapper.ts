import { LeaveRequestEntity, EmployeeEntity } from '../../../../database/schema';
import { LeaveResponseDto, LeaveEmployeeSummaryDto } from '../dto/leave.dto';

export interface LeaveDetailResult {
  leaveRequest: LeaveRequestEntity;
  employee: EmployeeEntity | null;
}

export class LeaveMapper {
  static toResponseDto(result: LeaveDetailResult): LeaveResponseDto {
    const { leaveRequest, employee } = result;

    let employeeSummary: LeaveEmployeeSummaryDto | null = null;
    if (employee) {
      employeeSummary = {
        id: employee.id,
        firstName: employee.firstName,
        lastName: employee.lastName,
        email: employee.email,
        employeeCode: employee.employeeCode,
      };
    }

    return {
      id: leaveRequest.id,
      organizationId: leaveRequest.organizationId,
      employeeId: leaveRequest.employeeId,
      leaveType: leaveRequest.leaveType as any,
      startDate: leaveRequest.startDate instanceof Date ? leaveRequest.startDate.toISOString() : String(leaveRequest.startDate),
      endDate: leaveRequest.endDate instanceof Date ? leaveRequest.endDate.toISOString() : String(leaveRequest.endDate),
      totalDays: Number(leaveRequest.totalDays),
      reason: leaveRequest.reason ?? null,
      status: leaveRequest.status as any,
      approvedById: leaveRequest.approvedById ?? null,
      createdAt: leaveRequest.createdAt instanceof Date ? leaveRequest.createdAt.toISOString() : String(leaveRequest.createdAt),
      updatedAt: leaveRequest.updatedAt instanceof Date ? leaveRequest.updatedAt.toISOString() : String(leaveRequest.updatedAt),
      employee: employeeSummary,
    };
  }

  static toListResponseDtoList(results: LeaveDetailResult[]): LeaveResponseDto[] {
    return results.map((r) => this.toResponseDto(r));
  }
}
