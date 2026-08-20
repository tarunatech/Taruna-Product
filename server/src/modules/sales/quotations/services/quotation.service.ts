import { QuotationRepository } from '../repositories/quotation.repository';
import { CreateQuotationDto, UpdateQuotationDto, QuotationQueryDto, QuotationResponseDto } from '../dto/quotation.dto';
import { QuotationMapper } from '../mappers/quotation.mapper';
import { NotFoundError } from '../../../../common/errors/HttpErrors';
import { PaginatedResult } from '../../../../common/types/common.types';

export class QuotationService {
  constructor(private repo: QuotationRepository = new QuotationRepository()) {}

  async getAll(query: QuotationQueryDto): Promise<PaginatedResult<QuotationResponseDto>> {
    const { items, total } = await this.repo.findAll(query);
    const page = query.page || 1;
    const limit = query.limit || 10;

    return {
      items: QuotationMapper.toResponseDtoList(items),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getById(id: string): Promise<QuotationResponseDto> {
    const item = await this.repo.findById(id);
    if (!item) {
      throw new NotFoundError(`Quotation with ID ${id} not found`);
    }
    return QuotationMapper.toResponseDto(item);
  }

  async create(data: CreateQuotationDto, userId?: string): Promise<QuotationResponseDto> {
    const created = await this.repo.create({
      ...data,
      createdById: userId || null,
    });
    return QuotationMapper.toResponseDto(created);
  }

  async update(id: string, data: UpdateQuotationDto): Promise<QuotationResponseDto> {
    const updated = await this.repo.update(id, data);
    if (!updated) {
      throw new NotFoundError(`Quotation with ID ${id} not found`);
    }
    return QuotationMapper.toResponseDto(updated);
  }

  async delete(id: string): Promise<void> {
    const deleted = await this.repo.delete(id);
    if (!deleted) {
      throw new NotFoundError(`Quotation with ID ${id} not found`);
    }
  }
}
