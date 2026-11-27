export type HrExpenseStatus = 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'PAID';

export interface HrExpenseFilterOptions {
  page?: number;
  limit?: number;
  employeeId?: string;
  status?: HrExpenseStatus;
  category?: string;
  startDate?: string;
  endDate?: string;
}
