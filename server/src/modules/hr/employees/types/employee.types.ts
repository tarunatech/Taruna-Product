export type EmployeeStatus =
  | 'ACTIVE'
  | 'INACTIVE'
  | 'ON_LEAVE'
  | 'TERMINATED';

export type EmploymentType =
  | 'FULL_TIME'
  | 'PART_TIME'
  | 'CONTRACT'
  | 'INTERN';

export interface EmployeeFilterOptions {
  status?:         EmployeeStatus;
  departmentId?:   string;
  employmentType?: EmploymentType;
  search?:         string;
  page?:           number;
  limit?:          number;
}
