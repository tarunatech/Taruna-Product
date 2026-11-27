import { EmployeeEntity, DepartmentEntity } from '../../../../database/schema';
import {
  EmployeeResponseDto,
  EmployeeListResponseDto,
  EmployeeDepartmentSummaryDto,
} from '../dto/employee.dto';

export interface EmployeeDetailResult {
  employee:   EmployeeEntity;
  department: DepartmentEntity | null;
}

export interface EmployeeWithDepartmentRow {
  employee:   EmployeeEntity;
  department: DepartmentEntity | null;
}

export class EmployeeMapper {
  static toDepartmentSummaryDto(
    department: DepartmentEntity | null
  ): EmployeeDepartmentSummaryDto | undefined {
    if (!department) return undefined;
    return {
      id:   department.id,
      name: department.name,
      code: department.code ?? null,
    };
  }

  static toResponseDto(result: EmployeeDetailResult): EmployeeResponseDto {
    const { employee: e, department } = result;
    return {
      id:             e.id,
      organizationId: e.organizationId,
      employeeCode:   e.employeeCode,
      firstName:      e.firstName,
      lastName:       e.lastName,
      fullName:       `${e.firstName} ${e.lastName}`,
      email:          e.email,
      phone:          e.phone ?? null,
      departmentId:   e.departmentId ?? null,
      department:     this.toDepartmentSummaryDto(department),
      designation:    e.designation ?? null,
      employmentType: e.employmentType,
      joiningDate:    e.joiningDate ?? null,
      salary:         e.salary ? Number(e.salary) : null,
      status:         e.status,
      address:        e.address ?? null,
      city:           e.city ?? null,
      notes:          e.notes ?? null,
      createdById:    e.createdById ?? null,
      createdAt:      e.createdAt,
      updatedAt:      e.updatedAt,
    };
  }

  static toListResponseDto(row: EmployeeWithDepartmentRow): EmployeeListResponseDto {
    const { employee: e, department } = row;
    return {
      id:             e.id,
      organizationId: e.organizationId,
      employeeCode:   e.employeeCode,
      firstName:      e.firstName,
      lastName:       e.lastName,
      fullName:       `${e.firstName} ${e.lastName}`,
      email:          e.email,
      phone:          e.phone ?? null,
      departmentId:   e.departmentId ?? null,
      departmentName: department?.name ?? null,
      designation:    e.designation ?? null,
      employmentType: e.employmentType,
      status:         e.status,
      joiningDate:    e.joiningDate ?? null,
      createdAt:      e.createdAt,
      updatedAt:      e.updatedAt,
    };
  }

  static toListResponseDtoList(rows: EmployeeWithDepartmentRow[]): EmployeeListResponseDto[] {
    return rows.map((r) => this.toListResponseDto(r));
  }
}
