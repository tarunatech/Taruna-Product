import { AttendanceRepository } from '../repositories/attendance.repository';
import { AttendanceMapper } from '../mappers/attendance.mapper';
import { CreateAttendanceDto, UpdateAttendanceDto, AttendanceQueryDto } from '../dto/attendance.dto';
import { AppError } from '../../../../common/errors/AppError';

export class AttendanceService {
  constructor(private repo: AttendanceRepository = new AttendanceRepository()) {}

  async getAll(organizationId: string, query: AttendanceQueryDto) {
    const { rows, total } = await this.repo.findAll(organizationId, query);
    return {
      data: AttendanceMapper.toListResponseDtoList(rows),
      total,
      page: query.page ?? 1,
      limit: query.limit ?? 10,
    };
  }

  async getById(organizationId: string, id: string) {
    const result = await this.repo.findById(organizationId, id);
    if (!result) throw new AppError('Attendance record not found', 404);
    return AttendanceMapper.toResponseDto(result);
  }

  async create(organizationId: string, data: CreateAttendanceDto) {
    const created = await this.repo.create(organizationId, data);
    const result = await this.repo.findById(organizationId, created.id);
    return AttendanceMapper.toResponseDto(result!);
  }

  async update(organizationId: string, id: string, data: UpdateAttendanceDto) {
    await this.getById(organizationId, id);
    const updated = await this.repo.update(organizationId, id, data);
    if (!updated) throw new AppError('Attendance record not found', 404);
    const result = await this.repo.findById(organizationId, id);
    return AttendanceMapper.toResponseDto(result!);
  }

  async delete(organizationId: string, id: string) {
    await this.getById(organizationId, id);
    const deleted = await this.repo.delete(organizationId, id);
    if (!deleted) throw new AppError('Attendance record not found', 404);
  }
}
