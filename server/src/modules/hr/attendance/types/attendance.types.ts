export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'HALF_DAY' | 'LATE';

export interface AttendanceFilterOptions {
  page?: number;
  limit?: number;
  employeeId?: string;
  status?: AttendanceStatus;
  startDate?: string;
  endDate?: string;
}
