import { DepartmentEntity, EmployeeEntity } from '../../../../database/schema';
import { DepartmentResponseDto, DepartmentListResponseDto } from '../dto/department.dto';

export interface DepartmentDetailResult {
  department:    DepartmentEntity;
  parent:        DepartmentEntity | null;
  manager:       EmployeeEntity | null;
  employeeCount: number;
}

export class DepartmentMapper {
  static toResponseDto(result: DepartmentDetailResult): DepartmentResponseDto {
    const { department: d, parent, manager, employeeCount } = result;
    return {
      id:             d.id,
      organizationId: d.organizationId,
      name:           d.name,
      code:           d.code ?? null,
      parentId:       d.parentId ?? null,
      parentName:     parent?.name ?? null,
      managerId:      d.managerId ?? null,
      managerName:    manager ? `${manager.firstName} ${manager.lastName}` : null,
      description:    d.description ?? null,
      employeeCount,
      createdAt:      d.createdAt,
      updatedAt:      d.updatedAt,
    };
  }

  static toListResponseDto(result: DepartmentDetailResult): DepartmentListResponseDto {
    const { department: d, parent, manager, employeeCount } = result;
    return {
      id:             d.id,
      organizationId: d.organizationId,
      name:           d.name,
      code:           d.code ?? null,
      parentId:       d.parentId ?? null,
      parentName:     parent?.name ?? null,
      managerId:      d.managerId ?? null,
      managerName:    manager ? `${manager.firstName} ${manager.lastName}` : null,
      employeeCount,
      createdAt:      d.createdAt,
      updatedAt:      d.updatedAt,
    };
  }

  static toListResponseDtoList(results: DepartmentDetailResult[]): DepartmentListResponseDto[] {
    return results.map((r) => this.toListResponseDto(r));
  }
}
