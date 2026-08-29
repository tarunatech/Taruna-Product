import { z } from 'zod';
import {
  createDepartmentSchema,
  updateDepartmentSchema,
  departmentQuerySchema,
} from '../validators/department.validator';

// Inferred request types from Zod schemas
export type CreateDepartmentDto  = z.infer<typeof createDepartmentSchema>;
export type UpdateDepartmentDto  = z.infer<typeof updateDepartmentSchema>;
export type DepartmentQueryDto   = z.infer<typeof departmentQuerySchema>;

// Detailed department response
export interface DepartmentResponseDto {
  id:             string;
  organizationId: string;
  name:           string;
  code:           string | null;
  parentId:       string | null;
  parentName:     string | null;
  managerId:      string | null;
  managerName:    string | null;
  description:    string | null;
  employeeCount:  number;
  createdAt:      Date;
  updatedAt:      Date;
}

// Compact department response for list views
export interface DepartmentListResponseDto {
  id:             string;
  organizationId: string;
  name:           string;
  code:           string | null;
  parentId:       string | null;
  parentName:     string | null;
  managerId:      string | null;
  managerName:    string | null;
  employeeCount:  number;
  createdAt:      Date;
  updatedAt:      Date;
}
