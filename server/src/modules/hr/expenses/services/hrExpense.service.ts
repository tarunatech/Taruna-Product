import { HrExpenseRepository } from '../repositories/hrExpense.repository';
import { HrExpenseMapper } from '../mappers/hrExpense.mapper';
import {
  CreateHrExpenseDto,
  UpdateHrExpenseDto,
  UpdateHrExpenseStatusDto,
  HrExpenseQueryDto,
} from '../dto/hrExpense.dto';
import { AppError } from '../../../../common/errors/AppError';

export class HrExpenseService {
  constructor(private repo: HrExpenseRepository = new HrExpenseRepository()) {}

  async getAll(organizationId: string, query: HrExpenseQueryDto) {
    const { rows, total } = await this.repo.findAll(organizationId, query);
    return {
      data: HrExpenseMapper.toListResponseDtoList(rows),
      total,
      page: query.page ?? 1,
      limit: query.limit ?? 10,
    };
  }

  async getById(organizationId: string, id: string) {
    const result = await this.repo.findById(organizationId, id);
    if (!result) throw new AppError('Expense claim not found', 404);
    return HrExpenseMapper.toResponseDto(result);
  }

  async create(organizationId: string, data: CreateHrExpenseDto) {
    const created = await this.repo.create(organizationId, data);
    const result = await this.repo.findById(organizationId, created.id);
    return HrExpenseMapper.toResponseDto(result!);
  }

  async update(organizationId: string, id: string, data: UpdateHrExpenseDto) {
    await this.getById(organizationId, id);
    const updated = await this.repo.update(organizationId, id, data);
    if (!updated) throw new AppError('Expense claim not found', 404);
    const result = await this.repo.findById(organizationId, id);
    return HrExpenseMapper.toResponseDto(result!);
  }

  async updateStatus(organizationId: string, id: string, dto: UpdateHrExpenseStatusDto, userId?: string) {
    await this.getById(organizationId, id);
    const approvedById = dto.status === 'APPROVED' || dto.status === 'PAID' ? userId : null;
    const updated = await this.repo.updateStatus(organizationId, id, dto.status, approvedById);
    if (!updated) throw new AppError('Expense claim not found', 404);
    const result = await this.repo.findById(organizationId, id);
    return HrExpenseMapper.toResponseDto(result!);
  }

  async delete(organizationId: string, id: string) {
    await this.getById(organizationId, id);
    const deleted = await this.repo.delete(organizationId, id);
    if (!deleted) throw new AppError('Expense claim not found', 404);
  }
}
