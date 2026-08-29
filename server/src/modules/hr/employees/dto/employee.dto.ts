import { z } from 'zod';
import {
  createEmployeeSchema,
  updateEmployeeSchema,
  updateEmployeeStatusSchema,
  employeeQuerySchema,
} from '../validators/employee.validator';

// Inferred request types from Zod schemas
export type CreateEmployeeDto    = z.infer<typeof createEmployeeSchema>;
export type UpdateEmployeeDto    = z.infer<typeof updateEmployeeSchema>;
export type UpdateEmployeeStatusDto = z.infer<typeof updateEmployeeStatusSchema>;
export type EmployeeQueryDto     = z.infer<typeof employeeQuerySchema>;

// Department summary embedded in employee responses
export interface EmployeeDepartmentSummaryDto {
  id:   string;
  name: string;
  code: string | null;
}

// Detailed employee response
export interface EmployeeResponseDto {
  id:             string;
  organizationId: string;
  employeeCode:   string;
  firstName:      string;
  lastName:       string;
  fullName:       string;
  email:          string;
  phone:          string | null;
  departmentId:   string | null;
  department?:    EmployeeDepartmentSummaryDto;
  designation:    string | null;
  employmentType: string;
  joiningDate:    Date | null;
  salary:         number | null;
  status:         string;
  address:        string | null;
  city:           string | null;
  notes:          string | null;
  createdById:    string | null;
  createdAt:      Date;
  updatedAt:      Date;
}

// Compact employee response for list views
export interface EmployeeListResponseDto {
  id:             string;
  organizationId: string;
  employeeCode:   string;
  firstName:      string;
  lastName:       string;
  fullName:       string;
  email:          string;
  phone:          string | null;
  departmentId:   string | null;
  departmentName: string | null;
  designation:    string | null;
  employmentType: string;
  status:         string;
  joiningDate:    Date | null;
  createdAt:      Date;
  updatedAt:      Date;
}
