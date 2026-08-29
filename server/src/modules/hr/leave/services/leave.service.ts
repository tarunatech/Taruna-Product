import { LeaveRepository } from '../repositories/leave.repository';
import { LeaveMapper } from '../mappers/leave.mapper';
import { CreateLeaveDto, UpdateLeaveDto, UpdateLeaveStatusDto, LeaveQueryDto } from '../dto/leave.dto';
import { AppError } from '../../../../common/errors/AppError';

export class LeaveService {
  constructor(private repo: LeaveRepository = new LeaveRepository()) {}

  async getAll(organizationId: string, query: LeaveQueryDto) {
    const { rows, total } = await this.repo.findAll(organizationId, query);
    return {
      data: LeaveMapper.toListResponseDtoList(rows),
      total,
      page: query.page ?? 1,
      limit: query.limit ?? 10,
    };
  }

  async getById(organizationId: string, id: string) {
    const result = await this.repo.findById(organizationId, id);
    if (!result) throw new AppError('Leave request not found', 404);
    return LeaveMapper.toResponseDto(result);
  }

  async create(organizationId: string, data: CreateLeaveDto) {
    const created = await this.repo.create(organizationId, data);
    const result = await this.repo.findById(organizationId, created.id);
    return LeaveMapper.toResponseDto(result!);
  }

  async update(organizationId: string, id: string, data: UpdateLeaveDto) {
    await this.getById(organizationId, id);
    const updated = await this.repo.update(organizationId, id, data);
    if (!updated) throw new AppError('Leave request not found', 404);
    const result = await this.repo.findById(organizationId, id);
    return LeaveMapper.toResponseDto(result!);
  }

  async updateStatus(organizationId: string, id: string, dto: UpdateLeaveStatusDto, userId?: string) {
    await this.getById(organizationId, id);
    const approvedById = dto.status === 'APPROVED' || dto.status === 'REJECTED' ? userId : null;
    const updated = await this.repo.updateStatus(organizationId, id, dto.status, approvedById);
    if (!updated) throw new AppError('Leave request not found', 404);
    const result = await this.repo.findById(organizationId, id);
    return LeaveMapper.toResponseDto(result!);
  }

  async delete(organizationId: string, id: string) {
    await this.getById(organizationId, id);
    const deleted = await this.repo.delete(organizationId, id);
    if (!deleted) throw new AppError('Leave request not found', 404);
  }
}
