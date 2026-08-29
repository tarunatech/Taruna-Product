import { DepartmentRepository } from '../repositories/department.repository';
import { DepartmentMapper } from '../mappers/department.mapper';
import { CreateDepartmentDto, UpdateDepartmentDto, DepartmentQueryDto } from '../dto/department.dto';
import { AppError } from '../../../../common/errors/AppError';

export class DepartmentService {
  constructor(private repo: DepartmentRepository = new DepartmentRepository()) {}

  async getAll(organizationId: string, query: DepartmentQueryDto) {
    const { rows, total } = await this.repo.findAll(organizationId, query);
    return {
      data:  DepartmentMapper.toListResponseDtoList(rows),
      total,
      page:  query.page  ?? 1,
      limit: query.limit ?? 10,
    };
  }

  async getById(organizationId: string, id: string) {
    const result = await this.repo.findById(organizationId, id);
    if (!result) throw new AppError('Department not found', 404);
    return DepartmentMapper.toResponseDto(result);
  }

  async create(organizationId: string, data: CreateDepartmentDto) {
    const created = await this.repo.create(organizationId, data);
    const result  = await this.repo.findById(organizationId, created.id);
    return DepartmentMapper.toResponseDto(result!);
  }

  async update(organizationId: string, id: string, data: UpdateDepartmentDto) {
    await this.getById(organizationId, id);
    const updated = await this.repo.update(organizationId, id, data);
    if (!updated) throw new AppError('Department not found', 404);
    const result = await this.repo.findById(organizationId, id);
    return DepartmentMapper.toResponseDto(result!);
  }

  async delete(organizationId: string, id: string) {
    await this.getById(organizationId, id);
    const deleted = await this.repo.delete(organizationId, id);
    if (!deleted) throw new AppError('Department not found', 404);
  }
}
