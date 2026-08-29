import { EmployeeRepository } from '../repositories/employee.repository';
import { EmployeeMapper } from '../mappers/employee.mapper';
import { CreateEmployeeDto, UpdateEmployeeDto, EmployeeQueryDto } from '../dto/employee.dto';
import { AppError } from '../../../../common/errors/AppError';

export class EmployeeService {
  constructor(private repo: EmployeeRepository = new EmployeeRepository()) {}

  // ─── Get All ──────────────────────────────────────────────────────────────────
  async getAll(organizationId: string, query: EmployeeQueryDto) {
    const { rows, total } = await this.repo.findAll(organizationId, query);
    return {
      data:  EmployeeMapper.toListResponseDtoList(rows),
      total,
      page:  query.page  ?? 1,
      limit: query.limit ?? 10,
    };
  }

  // ─── Get By ID ────────────────────────────────────────────────────────────────
  async getById(organizationId: string, id: string) {
    const result = await this.repo.findById(organizationId, id);
    if (!result) throw new AppError('Employee not found', 404);
    return EmployeeMapper.toResponseDto(result);
  }

  // ─── Create ───────────────────────────────────────────────────────────────────
  async create(organizationId: string, data: CreateEmployeeDto, createdById: string) {
    const existing = await this.repo.findByEmail(organizationId, data.email);
    if (existing) throw new AppError('An employee with this email already exists', 409);

    const created = await this.repo.create(organizationId, data, createdById);
    const result  = await this.repo.findById(organizationId, created.id);
    return EmployeeMapper.toResponseDto(result!);
  }

  // ─── Update ───────────────────────────────────────────────────────────────────
  async update(organizationId: string, id: string, data: UpdateEmployeeDto) {
    await this.getById(organizationId, id);
    const updated = await this.repo.update(organizationId, id, data);
    if (!updated) throw new AppError('Employee not found', 404);
    const result = await this.repo.findById(organizationId, id);
    return EmployeeMapper.toResponseDto(result!);
  }

  // ─── Update Status ────────────────────────────────────────────────────────────
  async updateStatus(organizationId: string, id: string, status: string) {
    await this.getById(organizationId, id);
    const updated = await this.repo.updateStatus(organizationId, id, status);
    if (!updated) throw new AppError('Employee not found', 404);
    const result = await this.repo.findById(organizationId, id);
    return EmployeeMapper.toResponseDto(result!);
  }

  // ─── Delete ───────────────────────────────────────────────────────────────────
  async delete(organizationId: string, id: string) {
    await this.getById(organizationId, id);
    const deleted = await this.repo.delete(organizationId, id);
    if (!deleted) throw new AppError('Employee not found', 404);
  }
}
