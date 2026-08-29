import { db } from '../../../../database/db';
import { attendance, employees, AttendanceEntity, EmployeeEntity } from '../../../../database/schema';
import { eq, and, gte, lte, count, SQL } from 'drizzle-orm';
import { CreateAttendanceDto, UpdateAttendanceDto } from '../dto/attendance.dto';
import { AttendanceFilterOptions } from '../types/attendance.types';
import { AttendanceDetailResult } from '../mappers/attendance.mapper';

export class AttendanceRepository {
  async findAll(
    organizationId: string,
    filters: AttendanceFilterOptions
  ): Promise<{ rows: AttendanceDetailResult[]; total: number }> {
    const { page = 1, limit = 10, employeeId, status, startDate, endDate } = filters;
    const offset = (page - 1) * limit;

    const conditions: SQL[] = [eq(attendance.organizationId, organizationId)];

    if (employeeId) conditions.push(eq(attendance.employeeId, employeeId));
    if (status) conditions.push(eq(attendance.status, status as any));
    if (startDate) conditions.push(gte(attendance.date, new Date(startDate)));
    if (endDate) conditions.push(lte(attendance.date, new Date(endDate)));

    const where = and(...conditions);

    const [rows, [{ totalCount }]] = await Promise.all([
      db
        .select()
        .from(attendance)
        .leftJoin(employees, eq(attendance.employeeId, employees.id))
        .where(where)
        .limit(limit)
        .offset(offset),
      db.select({ totalCount: count() }).from(attendance).where(where),
    ]);

    return {
      rows: rows.map((r: { attendance: AttendanceEntity; employees: EmployeeEntity | null }) => ({
        attendance: r.attendance,
        employee: r.employees,
      })),
      total: Number(totalCount),
    };
  }

  async findById(organizationId: string, id: string): Promise<AttendanceDetailResult | null> {
    const [row] = await db
      .select()
      .from(attendance)
      .leftJoin(employees, eq(attendance.employeeId, employees.id))
      .where(and(eq(attendance.id, id), eq(attendance.organizationId, organizationId)))
      .limit(1);

    if (!row) return null;
    return { attendance: row.attendance, employee: row.employees };
  }

  async create(organizationId: string, data: CreateAttendanceDto) {
    const { date, checkIn, checkOut, ...rest } = data;
    const [created] = await db
      .insert(attendance)
      .values({
        ...rest,
        organizationId,
        date: new Date(date),
        checkIn: checkIn ? new Date(checkIn) : null,
        checkOut: checkOut ? new Date(checkOut) : null,
      })
      .returning();
    return created;
  }

  async update(organizationId: string, id: string, data: UpdateAttendanceDto) {
    const { date, checkIn, checkOut, ...rest } = data;
    const updateData: Record<string, any> = { ...rest, updatedAt: new Date() };

    if (date !== undefined) updateData.date = new Date(date);
    if (checkIn !== undefined) updateData.checkIn = checkIn ? new Date(checkIn) : null;
    if (checkOut !== undefined) updateData.checkOut = checkOut ? new Date(checkOut) : null;

    const [updated] = await db
      .update(attendance)
      .set(updateData)
      .where(and(eq(attendance.id, id), eq(attendance.organizationId, organizationId)))
      .returning();
    return updated ?? null;
  }

  async delete(organizationId: string, id: string): Promise<boolean> {
    const [deleted] = await db
      .delete(attendance)
      .where(and(eq(attendance.id, id), eq(attendance.organizationId, organizationId)))
      .returning();
    return !!deleted;
  }
}
