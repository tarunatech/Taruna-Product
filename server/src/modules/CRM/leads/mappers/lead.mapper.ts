import { LeadEntity } from '../../../../database/schema/leads';
import { LeadResponseDto } from '../dto/lead.dto';

export class LeadMapper {
  static toDto(entity: LeadEntity): LeadResponseDto {
    return {
      id: entity.id,
      organizationId: entity.organizationId,
      leadNumber: entity.leadNumber,
      title: entity.title,
      firstName: entity.firstName,
      lastName: entity.lastName,
      companyName: entity.companyName,
      email: entity.email,
      phone: entity.phone,
      source: entity.source as any,
      status: entity.status as any,
      assignedToId: entity.assignedToId,
      estimatedValue: entity.estimatedValue,
      currency: entity.currency,
      description: entity.description,
      requirementDetails: entity.requirementDetails,
      expectedCloseDate: entity.expectedCloseDate ? entity.expectedCloseDate.toISOString() : null,
      convertedCustomerId: entity.convertedCustomerId,
      convertedContactId: entity.convertedContactId,
      convertedOpportunityId: entity.convertedOpportunityId,
      createdById: entity.createdById,
      createdAt: entity.createdAt.toISOString(),
      updatedAt: entity.updatedAt.toISOString(),
    };
  }
}
