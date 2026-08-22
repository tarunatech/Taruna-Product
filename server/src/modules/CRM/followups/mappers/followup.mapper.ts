import { FollowupEntity } from '../../../../database/schema/followups';
import { FollowupResponseDto } from '../dto/followup.dto';

export class FollowupMapper {
  static toDto(entity: FollowupEntity): FollowupResponseDto {
    return {
      id: entity.id,
      organizationId: entity.organizationId,
      title: entity.title,
      notes: entity.notes,
      scheduledAt: entity.scheduledAt.toISOString(),
      status: entity.status as any,
      priority: entity.priority as any,
      leadId: entity.leadId,
      opportunityId: entity.opportunityId,
      customerId: entity.customerId,
      assignedToId: entity.assignedToId,
      completedById: entity.completedById,
      completedAt: entity.completedAt ? entity.completedAt.toISOString() : null,
      createdById: entity.createdById,
      createdAt: entity.createdAt.toISOString(),
      updatedAt: entity.updatedAt.toISOString(),
    };
  }
}
