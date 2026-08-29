import { db } from '../../../../database/db';
import { leaveRequests, employees, LeaveRequestEntity, EmployeeEntity } from '../../../../database/schema';
import { eq, and, gte, lte, count, SQL } from 'drizzle-orm';
import { CreateLeaveDto, UpdateLeaveDto } from '../dto/leave.dto';
import { LeaveFilterOptions, LeaveStatus } from '../types/leave.types';
import { LeaveDetailResult } from '../mappers/leave.mapper';

export class LeaveRepository {
  async findAll(
    organizationId: string,
    filters: LeaveFilterOptions
  ): Promise<{ rows: LeaveDetailResult[]; total: number }> {
    const { page = 1, limit = 10, employeeId, status, leaveType, startDate, endDate } = filters;
    const offset = (page - 1) * limit;

    const conditions: SQL[] = [eq(leaveRequests.organizationId, organizationId)];

    if (employeeId) conditions.push(eq(leaveRequests.employeeId, employeeId));
    if (status) conditions.push(eq(leaveRequests.status, status as any));
    if (leaveType) conditions.push(eq(leaveRequests.leaveType, leaveType as any));
    if (startDate) conditions.push(gte(leaveRequests.startDate, new Date(startDate)));
    if (endDate) conditions.push(lte(leaveRequests.endDate, new Date(endDate)));

    const where = and(...conditions);

    const [rows, [{ totalCount }]] = await Promise.all([
      db
        .select()
        .from(leaveRequests)
        .leftJoin(employees, eq(leaveRequests.employeeId, employees.id))
        .where(where)
        .limit(limit)
        .offset(offset),
      db.select({ totalCount: count() }).from(leaveRequests).where(where),
    ]);

    return {
      rows: rows.map((r: { leave_requests: LeaveRequestEntity; employees: EmployeeEntity | null }) => ({
        leaveRequest: r.leave_requests,
        employee: r.employees,
      })),
      total: Number(totalCount),
    };
  }

  async findById(organizationId: string, id: string): Promise<LeaveDetailResult | null> {
    const [row] = await db
      .select()
      .from(leaveRequests)
      .leftJoin(employees, eq(leaveRequests.employeeId, employees.id))
      .where(and(eq(leaveRequests.id, id), eq(leaveRequests.organizationId, organizationId)))
      .limit(1);

    if (!row) return null;
    return { leaveRequest: row.leave_requests, employee: row.employees };
  }

  async create(organizationId: string, data: CreateLeaveDto) {
    const { startDate, endDate, totalDays, ...rest } = data;
    const [created] = await db
      .insert(leaveRequests)
      .values({
        ...rest,
        organizationId,
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        totalDays: String(totalDays),
      })
      .returning();
    return created;
  }

  async update(organizationId: string, id: string, data: UpdateLeaveDto) {
    const { startDate, endDate, totalDays, ...rest } = data;
    const updateData: Record<string, any> = { ...rest, updatedAt: new Date() };

    if (startDate !== undefined) updateData.startDate = new Date(startDate);
    if (endDate !== undefined) updateData.endDate = new Date(endDate);
    if (totalDays !== undefined) updateData.totalDays = String(totalDays);

    const [updated] = await db
      .update(leaveRequests)
      .set(updateData)
      .where(and(eq(leaveRequests.id, id), eq(leaveRequests.organizationId, organizationId)))
      .returning();
    return updated ?? null;
  }

  async updateStatus(organizationId: string, id: string, status: LeaveStatus, approvedById?: string | null) {
    const updateData: Record<string, any> = {
      status,
      updatedAt: new Date(),
    };
    if (approvedById !== undefined) {
      updateData.approvedById = approvedById;
    }

    const [updated] = await db
      .update(leaveRequests)
      .set(updateData)
      .where(and(eq(leaveRequests.id, id), eq(leaveRequests.organizationId, organizationId)))
      .returning();
    return updated ?? null;
  }

  async delete(organizationId: string, id: string): Promise<boolean> {
    const [deleted] = await db
      .delete(leaveRequests)
      .where(and(eq(leaveRequests.id, id), eq(leaveRequests.organizationId, organizationId)))
      .returning();
    return !!deleted;
  }
}
