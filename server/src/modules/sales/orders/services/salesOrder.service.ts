import { SalesOrderRepository } from '../repositories/salesOrder.repository';
import { CreateSalesOrderDto, UpdateSalesOrderDto, SalesOrderQueryDto, SalesOrderResponseDto } from '../dto/salesOrder.dto';
import { SalesOrderMapper } from '../mappers/salesOrder.mapper';
import { NotFoundError } from '../../../../common/errors/HttpErrors';
import { PaginatedResult } from '../../../../common/types/common.types';

export class SalesOrderService {
  constructor(private repo: SalesOrderRepository = new SalesOrderRepository()) {}

  async getAll(query: SalesOrderQueryDto): Promise<PaginatedResult<SalesOrderResponseDto>> {
    const { items, total } = await this.repo.findAll(query);
    const page = query.page || 1;
    const limit = query.limit || 10;

    return {
      items: SalesOrderMapper.toResponseDtoList(items),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getById(id: string): Promise<SalesOrderResponseDto> {
    const item = await this.repo.findById(id);
    if (!item) {
      throw new NotFoundError(`Sales order with ID ${id} not found`);
    }
    return SalesOrderMapper.toResponseDto(item);
  }

  async create(data: CreateSalesOrderDto, userId?: string): Promise<SalesOrderResponseDto> {
    const created = await this.repo.create({
      ...data,
      createdById: userId || null,
    });
    return SalesOrderMapper.toResponseDto(created);
  }

  async update(id: string, data: UpdateSalesOrderDto): Promise<SalesOrderResponseDto> {
    const updated = await this.repo.update(id, data);
    if (!updated) {
      throw new NotFoundError(`Sales order with ID ${id} not found`);
    }
    return SalesOrderMapper.toResponseDto(updated);
  }

  async delete(id: string): Promise<void> {
    const deleted = await this.repo.delete(id);
    if (!deleted) {
      throw new NotFoundError(`Sales order with ID ${id} not found`);
    }
  }
}
