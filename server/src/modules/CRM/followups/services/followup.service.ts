import { FollowupRepository } from '../repositories/followup.repository';
import { FollowupMapper } from '../mappers/followup.mapper';
import { CreateFollowupDto, UpdateFollowupDto, FollowupResponseDto } from '../dto/followup.dto';
import { FollowupFilterQuery } from '../types/followup.types';
import { NotFoundError } from '../../../../common/errors/HttpErrors';

export class FollowupService {
  constructor(private repository: FollowupRepository = new FollowupRepository()) {}

  async getAll(
    organizationId: string,
    query: FollowupFilterQuery
  ): Promise<{ data: FollowupResponseDto[]; total: number; page: number; limit: number }> {
    const { data, total, page, limit } = await this.repository.findAll(organizationId, query);
    return {
      data: data.map(FollowupMapper.toDto),
      total,
      page,
      limit,
    };
  }

  async getById(organizationId: string, id: string): Promise<FollowupResponseDto> {
    const fol = await this.repository.findById(organizationId, id);
    if (!fol) {
      throw new NotFoundError(`Follow-up with ID '${id}' not found`);
    }
    return FollowupMapper.toDto(fol);
  }

  async create(organizationId: string, createdById: string, dto: CreateFollowupDto): Promise<FollowupResponseDto> {
    const created = await this.repository.create({
      organizationId,
      title: dto.title,
      notes: dto.notes,
      scheduledAt: new Date(dto.scheduledAt),
      status: dto.status || 'PENDING',
      priority: dto.priority || 'MEDIUM',
      leadId: dto.leadId,
      opportunityId: dto.opportunityId,
      customerId: dto.customerId,
      assignedToId: dto.assignedToId,
      createdById,
    });

    return FollowupMapper.toDto(created);
  }

  async update(organizationId: string, id: string, dto: UpdateFollowupDto): Promise<FollowupResponseDto> {
    await this.getById(organizationId, id);

    const updatePayload: any = { ...dto };
    if (dto.scheduledAt) {
      updatePayload.scheduledAt = new Date(dto.scheduledAt);
    }

    const updated = await this.repository.update(organizationId, id, updatePayload);
    if (!updated) {
      throw new NotFoundError(`Follow-up with ID '${id}' not found`);
    }
    return FollowupMapper.toDto(updated);
  }

  async complete(organizationId: string, id: string, completedById: string): Promise<FollowupResponseDto> {
    await this.getById(organizationId, id);

    const updated = await this.repository.update(organizationId, id, {
      status: 'COMPLETED',
      completedById,
      completedAt: new Date(),
    });
    return FollowupMapper.toDto(updated!);
  }

  async delete(organizationId: string, id: string): Promise<void> {
    await this.getById(organizationId, id);
    await this.repository.delete(organizationId, id);
  }
}
