import { db } from '../../../../database/db';
import { employees, departments, EmployeeEntity, DepartmentEntity } from '../../../../database/schema';
import { eq, and, ilike, or, SQL, count } from 'drizzle-orm';
import { CreateEmployeeDto, UpdateEmployeeDto } from '../dto/employee.dto';
import { EmployeeFilterOptions } from '../types/employee.types';
import {
  EmployeeDetailResult,
  EmployeeWithDepartmentRow,
} from '../mappers/employee.mapper';

export class EmployeeRepository {
  // ─── Find All (list with department join) ────────────────────────────────────
  async findAll(
    organizationId: string,
    filters: EmployeeFilterOptions
  ): Promise<{ rows: EmployeeWithDepartmentRow[]; total: number }> {
    const { page = 1, limit = 10, search, status, departmentId, employmentType } = filters;
    const offset = (page - 1) * limit;

    const conditions: SQL[] = [eq(employees.organizationId, organizationId)];

    if (status)         conditions.push(eq(employees.status, status as any));
    if (departmentId)   conditions.push(eq(employees.departmentId, departmentId));
    if (employmentType) conditions.push(eq(employees.employmentType, employmentType as any));
    if (search) {
      conditions.push(
        or(
          ilike(employees.firstName, `%${search}%`),
          ilike(employees.lastName,  `%${search}%`),
          ilike(employees.email,     `%${search}%`),
          ilike(employees.employeeCode, `%${search}%`)
        )!
      );
    }

    const where = and(...conditions);

    const [rows, [{ totalCount }]] = await Promise.all([
      db
        .select()
        .from(employees)
        .leftJoin(departments, eq(employees.departmentId, departments.id))
        .where(where)
        .limit(limit)
        .offset(offset),
      db.select({ totalCount: count() }).from(employees).where(where),
    ]);

    return {
      rows: rows.map((r: { employees: EmployeeEntity; departments: DepartmentEntity | null }) => ({
        employee: r.employees,
        department: r.departments,
      })),
      total: Number(totalCount),
    };
  }

  // ─── Find By ID ───────────────────────────────────────────────────────────────
  async findById(organizationId: string, id: string): Promise<EmployeeDetailResult | null> {
    const [row] = await db
      .select()
      .from(employees)
      .leftJoin(departments, eq(employees.departmentId, departments.id))
      .where(and(eq(employees.id, id), eq(employees.organizationId, organizationId)))
      .limit(1);

    if (!row) return null;
    return { employee: row.employees, department: row.departments };
  }

  // ─── Find By Email ────────────────────────────────────────────────────────────
  async findByEmail(organizationId: string, email: string) {
    const [row] = await db
      .select()
      .from(employees)
      .where(and(eq(employees.email, email), eq(employees.organizationId, organizationId)))
      .limit(1);
    return row ?? null;
  }

  // ─── Create ───────────────────────────────────────────────────────────────────
  async create(organizationId: string, data: CreateEmployeeDto, createdById: string) {
    const { joiningDate, salary, ...rest } = data;
    const [created] = await db
      .insert(employees)
      .values({
        ...rest,
        employeeCode: data.employeeCode || `EMP-${Date.now()}`,
        joiningDate: joiningDate ? new Date(joiningDate) : null,
        salary: salary != null ? String(salary) : null,
        organizationId,
        createdById,
      })
      .returning();
    return created;
  }

  // ─── Update ───────────────────────────────────────────────────────────────────
  async update(organizationId: string, id: string, data: UpdateEmployeeDto) {
    const { salary, ...rest } = data;
    const updateData: Record<string, any> = { ...rest, updatedAt: new Date() };
    if (salary !== undefined) {
      updateData.salary = salary != null ? String(salary) : null;
    }
    const [updated] = await db
      .update(employees)
      .set(updateData)
      .where(and(eq(employees.id, id), eq(employees.organizationId, organizationId)))
      .returning();
    return updated ?? null;
  }

  // ─── Update Status ────────────────────────────────────────────────────────────
  async updateStatus(organizationId: string, id: string, status: string) {
    const [updated] = await db
      .update(employees)
      .set({ status: status as any, updatedAt: new Date() })
      .where(and(eq(employees.id, id), eq(employees.organizationId, organizationId)))
      .returning();
    return updated ?? null;
  }

  // ─── Delete ───────────────────────────────────────────────────────────────────
  async delete(organizationId: string, id: string): Promise<boolean> {
    const [deleted] = await db
      .delete(employees)
      .where(and(eq(employees.id, id), eq(employees.organizationId, organizationId)))
      .returning();
    return !!deleted;
  }
}
