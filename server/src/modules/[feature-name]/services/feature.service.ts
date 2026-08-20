import { FeatureRepository } from '../repositories/feature.repository';
import { CreateFeatureDto, UpdateFeatureDto, FeatureQueryDto, FeatureResponseDto } from '../dto/feature.dto';
import { FeatureMapper } from '../mappers/feature.mapper';
import { NotFoundError } from '../../../common/errors/HttpErrors';
import { PaginatedResult } from '../../../common/types/common.types';

export class FeatureService {
  constructor(private repo: FeatureRepository = new FeatureRepository()) {}

  async getAll(query: FeatureQueryDto): Promise<PaginatedResult<FeatureResponseDto>> {
    const { items, total } = await this.repo.findAll(query);
    const page = query.page || 1;
    const limit = query.limit || 10;

    return {
      items: FeatureMapper.toResponseDtoList(items),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getById(id: string): Promise<FeatureResponseDto> {
    const item = await this.repo.findById(id);
    if (!item) {
      throw new NotFoundError(`Feature item with ID ${id} not found`);
    }
    return FeatureMapper.toResponseDto(item);
  }

  async create(data: CreateFeatureDto, userId?: string): Promise<FeatureResponseDto> {
    const created = await this.repo.create({
      title: data.title,
      description: data.description,
      status: data.status || 'ACTIVE',
      createdById: userId || null,
    });
    return FeatureMapper.toResponseDto(created);
  }

  async update(id: string, data: UpdateFeatureDto): Promise<FeatureResponseDto> {
    const updated = await this.repo.update(id, data);
    if (!updated) {
      throw new NotFoundError(`Feature item with ID ${id} not found`);
    }
    return FeatureMapper.toResponseDto(updated);
  }

  async delete(id: string): Promise<void> {
    const deleted = await this.repo.delete(id);
    if (!deleted) {
      throw new NotFoundError(`Feature item with ID ${id} not found`);
    }
  }
}
