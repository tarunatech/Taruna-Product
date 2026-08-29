import { db } from '../../../../database/db';
import { hrExpenses, employees, HrExpenseEntity, EmployeeEntity } from '../../../../database/schema';
import { eq, and, gte, lte, ilike, count, SQL } from 'drizzle-orm';
import { CreateHrExpenseDto, UpdateHrExpenseDto } from '../dto/hrExpense.dto';
import { HrExpenseFilterOptions, HrExpenseStatus } from '../types/hrExpense.types';
import { HrExpenseDetailResult } from '../mappers/hrExpense.mapper';

export class HrExpenseRepository {
  async findAll(
    organizationId: string,
    filters: HrExpenseFilterOptions
  ): Promise<{ rows: HrExpenseDetailResult[]; total: number }> {
    const { page = 1, limit = 10, employeeId, status, category, startDate, endDate } = filters;
    const offset = (page - 1) * limit;

    const conditions: SQL[] = [eq(hrExpenses.organizationId, organizationId)];

    if (employeeId) conditions.push(eq(hrExpenses.employeeId, employeeId));
    if (status) conditions.push(eq(hrExpenses.status, status as any));
    if (category) conditions.push(ilike(hrExpenses.category, `%${category}%`));
    if (startDate) conditions.push(gte(hrExpenses.expenseDate, new Date(startDate)));
    if (endDate) conditions.push(lte(hrExpenses.expenseDate, new Date(endDate)));

    const where = and(...conditions);

    const [rows, [{ totalCount }]] = await Promise.all([
      db
        .select()
        .from(hrExpenses)
        .leftJoin(employees, eq(hrExpenses.employeeId, employees.id))
        .where(where)
        .limit(limit)
        .offset(offset),
      db.select({ totalCount: count() }).from(hrExpenses).where(where),
    ]);

    return {
      rows: rows.map((r: { hr_expenses: HrExpenseEntity; employees: EmployeeEntity | null }) => ({
        hrExpense: r.hr_expenses,
        employee: r.employees,
      })),
      total: Number(totalCount),
    };
  }

  async findById(organizationId: string, id: string): Promise<HrExpenseDetailResult | null> {
    const [row] = await db
      .select()
      .from(hrExpenses)
      .leftJoin(employees, eq(hrExpenses.employeeId, employees.id))
      .where(and(eq(hrExpenses.id, id), eq(hrExpenses.organizationId, organizationId)))
      .limit(1);

    if (!row) return null;
    return { hrExpense: row.hr_expenses, employee: row.employees };
  }

  async create(organizationId: string, data: CreateHrExpenseDto) {
    const { expenseDate, amount, ...rest } = data;
    const [created] = await db
      .insert(hrExpenses)
      .values({
        ...rest,
        organizationId,
        amount: String(amount),
        expenseDate: new Date(expenseDate),
      })
      .returning();
    return created;
  }

  async update(organizationId: string, id: string, data: UpdateHrExpenseDto) {
    const { expenseDate, amount, ...rest } = data;
    const updateData: Record<string, any> = { ...rest, updatedAt: new Date() };

    if (expenseDate !== undefined) updateData.expenseDate = new Date(expenseDate);
    if (amount !== undefined) updateData.amount = String(amount);

    const [updated] = await db
      .update(hrExpenses)
      .set(updateData)
      .where(and(eq(hrExpenses.id, id), eq(hrExpenses.organizationId, organizationId)))
      .returning();
    return updated ?? null;
  }

  async updateStatus(organizationId: string, id: string, status: HrExpenseStatus, approvedById?: string | null) {
    const updateData: Record<string, any> = {
      status,
      updatedAt: new Date(),
    };
    if (approvedById !== undefined) {
      updateData.approvedById = approvedById;
    }

    const [updated] = await db
      .update(hrExpenses)
      .set(updateData)
      .where(and(eq(hrExpenses.id, id), eq(hrExpenses.organizationId, organizationId)))
      .returning();
    return updated ?? null;
  }

  async delete(organizationId: string, id: string): Promise<boolean> {
    const [deleted] = await db
      .delete(hrExpenses)
      .where(and(eq(hrExpenses.id, id), eq(hrExpenses.organizationId, organizationId)))
      .returning();
    return !!deleted;
  }
}
