import { OpportunityEntity } from '../../../../database/schema/opportunities';
import { OpportunityResponseDto } from '../dto/opportunity.dto';

export class OpportunityMapper {
  static toDto(entity: OpportunityEntity): OpportunityResponseDto {
    return {
      id: entity.id,
      organizationId: entity.organizationId,
      opportunityNumber: entity.opportunityNumber,
      name: entity.name,
      leadId: entity.leadId,
      customerId: entity.customerId,
      contactId: entity.contactId,
      stage: entity.stage as any,
      assignedToId: entity.assignedToId,
      expectedValue: entity.expectedValue,
      probability: entity.probability,
      currency: entity.currency,
      expectedCloseDate: entity.expectedCloseDate ? entity.expectedCloseDate.toISOString() : null,
      description: entity.description,
      createdById: entity.createdById,
      createdAt: entity.createdAt.toISOString(),
      updatedAt: entity.updatedAt.toISOString(),
    };
  }
}
