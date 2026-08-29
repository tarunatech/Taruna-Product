import { db } from '../../../../database/db';
import { departments, employees, DepartmentEntity } from '../../../../database/schema';
import { eq, and, ilike, count, SQL } from 'drizzle-orm';
import { CreateDepartmentDto, UpdateDepartmentDto } from '../dto/department.dto';
import { DepartmentFilterOptions } from '../types/department.types';
import { DepartmentDetailResult } from '../mappers/department.mapper';

export class DepartmentRepository {
  // ─── Find All ─────────────────────────────────────────────────────────────────
  async findAll(
    organizationId: string,
    filters: DepartmentFilterOptions
  ): Promise<{ rows: DepartmentDetailResult[]; total: number }> {
    const { page = 1, limit = 10, search, parentId } = filters;
    const offset = (page - 1) * limit;

    const conditions: SQL[] = [eq(departments.organizationId, organizationId)];
    if (parentId) conditions.push(eq(departments.parentId, parentId));
    if (search)   conditions.push(ilike(departments.name, `%${search}%`));

    const where = and(...conditions);

    const rows = await db.select().from(departments).where(where).limit(limit).offset(offset);
    const [{ total }] = await db
      .select({ total: count() })
      .from(departments)
      .where(where);

    const results = await Promise.all(rows.map((d) => this.enrichOne(d)));
    return { rows: results, total: Number(total) };
  }

  // ─── Find By ID ───────────────────────────────────────────────────────────────
  async findById(organizationId: string, id: string): Promise<DepartmentDetailResult | null> {
    const [d] = await db
      .select()
      .from(departments)
      .where(and(eq(departments.id, id), eq(departments.organizationId, organizationId)))
      .limit(1);
    if (!d) return null;
    return this.enrichOne(d);
  }

  // ─── Create ───────────────────────────────────────────────────────────────────
  async create(organizationId: string, data: CreateDepartmentDto) {
    const [created] = await db
      .insert(departments)
      .values({ ...data, organizationId })
      .returning();
    return created;
  }

  // ─── Update ───────────────────────────────────────────────────────────────────
  async update(organizationId: string, id: string, data: UpdateDepartmentDto) {
    const [updated] = await db
      .update(departments)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(departments.id, id), eq(departments.organizationId, organizationId)))
      .returning();
    return updated ?? null;
  }

  // ─── Delete ───────────────────────────────────────────────────────────────────
  async delete(organizationId: string, id: string): Promise<boolean> {
    const [deleted] = await db
      .delete(departments)
      .where(and(eq(departments.id, id), eq(departments.organizationId, organizationId)))
      .returning();
    return !!deleted;
  }

  // ─── Enrich a single row with parent, manager, and employee count ─────────────
  private async enrichOne(d: DepartmentEntity): Promise<DepartmentDetailResult> {
    const [parentRow, managerRow, [{ empCount }]] = await Promise.all([
      d.parentId
        ? db.select().from(departments).where(eq(departments.id, d.parentId)).limit(1)
        : Promise.resolve([]),
      d.managerId
        ? db.select().from(employees).where(eq(employees.id, d.managerId)).limit(1)
        : Promise.resolve([]),
      db
        .select({ empCount: count() })
        .from(employees)
        .where(eq(employees.departmentId, d.id)),
    ]);

    return {
      department:    d,
      parent:        parentRow[0] ?? null,
      manager:       managerRow[0] ?? null,
      employeeCount: Number(empCount),
    };
  }
}
