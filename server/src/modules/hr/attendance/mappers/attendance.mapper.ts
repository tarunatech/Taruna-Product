import { AttendanceEntity, EmployeeEntity } from '../../../../database/schema';
import { AttendanceResponseDto, AttendanceEmployeeSummaryDto } from '../dto/attendance.dto';

export interface AttendanceDetailResult {
  attendance: AttendanceEntity;
  employee: EmployeeEntity | null;
}

export class AttendanceMapper {
  static toResponseDto(result: AttendanceDetailResult): AttendanceResponseDto {
    const { attendance, employee } = result;

    let employeeSummary: AttendanceEmployeeSummaryDto | null = null;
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
      id: attendance.id,
      organizationId: attendance.organizationId,
      employeeId: attendance.employeeId,
      date: attendance.date instanceof Date ? attendance.date.toISOString() : String(attendance.date),
      checkIn: attendance.checkIn ? (attendance.checkIn instanceof Date ? attendance.checkIn.toISOString() : String(attendance.checkIn)) : null,
      checkOut: attendance.checkOut ? (attendance.checkOut instanceof Date ? attendance.checkOut.toISOString() : String(attendance.checkOut)) : null,
      status: attendance.status as any,
      notes: attendance.notes ?? null,
      createdAt: attendance.createdAt instanceof Date ? attendance.createdAt.toISOString() : String(attendance.createdAt),
      updatedAt: attendance.updatedAt instanceof Date ? attendance.updatedAt.toISOString() : String(attendance.updatedAt),
      employee: employeeSummary,
    };
  }

  static toListResponseDtoList(results: AttendanceDetailResult[]): AttendanceResponseDto[] {
    return results.map((r) => this.toResponseDto(r));
  }
}
