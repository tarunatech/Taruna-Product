import { ActivityRepository } from '../repositories/activity.repository';
import { ActivityMapper } from '../mappers/activity.mapper';
import { CreateActivityDto, UpdateActivityDto, ActivityResponseDto } from '../dto/activity.dto';
import { ActivityFilterQuery } from '../types/activity.types';
import { NotFoundError } from '../../../../common/errors/HttpErrors';

export class ActivityService {
  constructor(private repository: ActivityRepository = new ActivityRepository()) {}

  async getAll(
    organizationId: string,
    query: ActivityFilterQuery
  ): Promise<{ data: ActivityResponseDto[]; total: number; page: number; limit: number }> {
    const { data, total, page, limit } = await this.repository.findAll(organizationId, query);
    return {
      data: data.map(ActivityMapper.toDto),
      total,
      page,
      limit,
    };
  }

  async getById(organizationId: string, id: string): Promise<ActivityResponseDto> {
    const act = await this.repository.findById(organizationId, id);
    if (!act) {
      throw new NotFoundError(`Activity with ID '${id}' not found`);
    }
    return ActivityMapper.toDto(act);
  }

  async create(organizationId: string, performedById: string, dto: CreateActivityDto): Promise<ActivityResponseDto> {
    const created = await this.repository.create({
      organizationId,
      type: dto.type,
      subject: dto.subject,
      description: dto.description,
      leadId: dto.leadId,
      opportunityId: dto.opportunityId,
      customerId: dto.customerId,
      contactId: dto.contactId,
      performedById,
      activityDate: dto.activityDate ? new Date(dto.activityDate) : new Date(),
    });

    return ActivityMapper.toDto(created);
  }

  async update(organizationId: string, id: string, dto: UpdateActivityDto): Promise<ActivityResponseDto> {
    await this.getById(organizationId, id);

    const updatePayload: any = { ...dto };
    if (dto.activityDate) {
      updatePayload.activityDate = new Date(dto.activityDate);
    }

    const updated = await this.repository.update(organizationId, id, updatePayload);
    if (!updated) {
      throw new NotFoundError(`Activity with ID '${id}' not found`);
    }
    return ActivityMapper.toDto(updated);
  }

  async delete(organizationId: string, id: string): Promise<void> {
    await this.getById(organizationId, id);
    await this.repository.delete(organizationId, id);
  }
}
