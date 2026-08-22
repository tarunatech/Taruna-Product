import { OpportunityRepository } from '../repositories/opportunity.repository';
import { OpportunityMapper } from '../mappers/opportunity.mapper';
import { CreateOpportunityDto, UpdateOpportunityDto, OpportunityResponseDto } from '../dto/opportunity.dto';
import { OpportunityFilterQuery } from '../types/opportunity.types';
import { NotFoundError } from '../../../../common/errors/HttpErrors';

export class OpportunityService {
  constructor(private repository: OpportunityRepository = new OpportunityRepository()) {}

  async getAll(
    organizationId: string,
    query: OpportunityFilterQuery
  ): Promise<{ data: OpportunityResponseDto[]; total: number; page: number; limit: number }> {
    const { data, total, page, limit } = await this.repository.findAll(organizationId, query);
    return {
      data: data.map(OpportunityMapper.toDto),
      total,
      page,
      limit,
    };
  }

  async getById(organizationId: string, id: string): Promise<OpportunityResponseDto> {
    const opp = await this.repository.findById(organizationId, id);
    if (!opp) {
      throw new NotFoundError(`Opportunity with ID '${id}' not found`);
    }
    return OpportunityMapper.toDto(opp);
  }

  async create(organizationId: string, createdById: string, dto: CreateOpportunityDto): Promise<OpportunityResponseDto> {
    const count = await this.repository.countByOrganization(organizationId);
    const opportunityNumber = dto.opportunityNumber || `OPP-${(count + 1).toString().padStart(5, '0')}`;

    const created = await this.repository.create({
      organizationId,
      opportunityNumber,
      name: dto.name,
      leadId: dto.leadId,
      customerId: dto.customerId,
      contactId: dto.contactId,
      stage: dto.stage || 'QUALIFICATION',
      assignedToId: dto.assignedToId,
      expectedValue: dto.expectedValue || 0,
      probability: dto.probability ?? 20,
      currency: dto.currency || 'USD',
      expectedCloseDate: dto.expectedCloseDate ? new Date(dto.expectedCloseDate) : null,
      description: dto.description,
      createdById,
    });

    return OpportunityMapper.toDto(created);
  }

  async update(organizationId: string, id: string, dto: UpdateOpportunityDto): Promise<OpportunityResponseDto> {
    await this.getById(organizationId, id);

    const updatePayload: any = { ...dto };
    if (dto.expectedCloseDate) {
      updatePayload.expectedCloseDate = new Date(dto.expectedCloseDate);
    }

    const updated = await this.repository.update(organizationId, id, updatePayload);
    if (!updated) {
      throw new NotFoundError(`Opportunity with ID '${id}' not found`);
    }
    return OpportunityMapper.toDto(updated);
  }

  async delete(organizationId: string, id: string): Promise<void> {
    await this.getById(organizationId, id);
    await this.repository.delete(organizationId, id);
  }
}
