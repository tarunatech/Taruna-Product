import { ActivityEntity } from '../../../../database/schema/activities';
import { ActivityResponseDto } from '../dto/activity.dto';

export class ActivityMapper {
  static toDto(entity: ActivityEntity): ActivityResponseDto {
    return {
      id: entity.id,
      organizationId: entity.organizationId,
      type: entity.type as any,
      subject: entity.subject,
      description: entity.description,
      leadId: entity.leadId,
      opportunityId: entity.opportunityId,
      customerId: entity.customerId,
      contactId: entity.contactId,
      performedById: entity.performedById,
      activityDate: entity.activityDate.toISOString(),
      createdAt: entity.createdAt.toISOString(),
      updatedAt: entity.updatedAt.toISOString(),
    };
  }
}
