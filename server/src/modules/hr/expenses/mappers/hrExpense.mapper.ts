import { HrExpenseEntity, EmployeeEntity } from '../../../../database/schema';
import { HrExpenseResponseDto, HrExpenseEmployeeSummaryDto } from '../dto/hrExpense.dto';

export interface HrExpenseDetailResult {
  hrExpense: HrExpenseEntity;
  employee: EmployeeEntity | null;
}

export class HrExpenseMapper {
  static toResponseDto(result: HrExpenseDetailResult): HrExpenseResponseDto {
    const { hrExpense, employee } = result;

    let employeeSummary: HrExpenseEmployeeSummaryDto | null = null;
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
      id: hrExpense.id,
      organizationId: hrExpense.organizationId,
      employeeId: hrExpense.employeeId,
      title: hrExpense.title,
      category: hrExpense.category,
      amount: Number(hrExpense.amount),
      currency: hrExpense.currency,
      expenseDate: hrExpense.expenseDate instanceof Date ? hrExpense.expenseDate.toISOString() : String(hrExpense.expenseDate),
      description: hrExpense.description ?? null,
      status: hrExpense.status as any,
      approvedById: hrExpense.approvedById ?? null,
      createdAt: hrExpense.createdAt instanceof Date ? hrExpense.createdAt.toISOString() : String(hrExpense.createdAt),
      updatedAt: hrExpense.updatedAt instanceof Date ? hrExpense.updatedAt.toISOString() : String(hrExpense.updatedAt),
      employee: employeeSummary,
    };
  }

  static toListResponseDtoList(results: HrExpenseDetailResult[]): HrExpenseResponseDto[] {
    return results.map((r) => this.toResponseDto(r));
  }
}
