import { LeadRepository } from '../repositories/lead.repository';
import { CRMCustomerRepository } from '../../customers/repositories/customer.repository';
import { ContactRepository } from '../../contacts/repositories/contact.repository';
import { OpportunityRepository } from '../../opportunities/repositories/opportunity.repository';
import { LeadMapper } from '../mappers/lead.mapper';
import { CreateLeadDto, UpdateLeadDto, ConvertLeadDto, LeadResponseDto } from '../dto/lead.dto';
import { LeadFilterQuery } from '../types/lead.types';
import { NotFoundError, BadRequestError } from '../../../../common/errors/HttpErrors';
import { db } from '../../../../database/db';
import { customers } from '../../../../database/schema/customers';
import { contacts } from '../../../../database/schema/contacts';
import { opportunities } from '../../../../database/schema/opportunities';
import { leads } from '../../../../database/schema/leads';
import { eq, and } from 'drizzle-orm';

export class LeadService {
  constructor(
    private repository: LeadRepository = new LeadRepository(),
    private customerRepo: CRMCustomerRepository = new CRMCustomerRepository(),
    private contactRepo: ContactRepository = new ContactRepository(),
    private opportunityRepo: OpportunityRepository = new OpportunityRepository()
  ) {}

  async getAll(
    organizationId: string,
    query: LeadFilterQuery
  ): Promise<{ data: LeadResponseDto[]; total: number; page: number; limit: number }> {
    const { data, total, page, limit } = await this.repository.findAll(organizationId, query);
    return {
      data: data.map(LeadMapper.toDto),
      total,
      page,
      limit,
    };
  }

  async getById(organizationId: string, id: string): Promise<LeadResponseDto> {
    const lead = await this.repository.findById(organizationId, id);
    if (!lead) {
      throw new NotFoundError(`Lead with ID '${id}' not found`);
    }
    return LeadMapper.toDto(lead);
  }

  async create(organizationId: string, createdById: string, dto: CreateLeadDto): Promise<LeadResponseDto> {
    const count = await this.repository.countByOrganization(organizationId);
    const leadNumber = dto.leadNumber || `LEAD-${(count + 1).toString().padStart(5, '0')}`;

    const created = await this.repository.create({
      organizationId,
      leadNumber,
      title: dto.title,
      firstName: dto.firstName,
      lastName: dto.lastName,
      companyName: dto.companyName,
      email: dto.email,
      phone: dto.phone,
      source: dto.source || 'WEBSITE',
      status: dto.status || 'NEW',
      assignedToId: dto.assignedToId,
      estimatedValue: dto.estimatedValue || 0,
      currency: dto.currency || 'USD',
      description: dto.description,
      requirementDetails: dto.requirementDetails,
      expectedCloseDate: dto.expectedCloseDate ? new Date(dto.expectedCloseDate) : null,
      createdById,
    });

    return LeadMapper.toDto(created);
  }

  async update(organizationId: string, id: string, dto: UpdateLeadDto): Promise<LeadResponseDto> {
    await this.getById(organizationId, id);

    const updatePayload: any = { ...dto };
    if (dto.expectedCloseDate) {
      updatePayload.expectedCloseDate = new Date(dto.expectedCloseDate);
    }

    const updated = await this.repository.update(organizationId, id, updatePayload);
    if (!updated) {
      throw new NotFoundError(`Lead with ID '${id}' not found`);
    }
    return LeadMapper.toDto(updated);
  }

  async assign(organizationId: string, id: string, assignedToId: string): Promise<LeadResponseDto> {
    await this.getById(organizationId, id);
    const updated = await this.repository.update(organizationId, id, { assignedToId });
    return LeadMapper.toDto(updated!);
  }

  async convert(organizationId: string, id: string, createdById: string, dto: ConvertLeadDto): Promise<LeadResponseDto> {
    const lead = await this.repository.findById(organizationId, id);
    if (!lead) {
      throw new NotFoundError(`Lead with ID '${id}' not found`);
    }
    if (lead.status === 'WON' && lead.convertedCustomerId) {
      throw new BadRequestError('Lead has already been converted');
    }

    const result = await db.transaction(async (tx) => {
      let createdCustomerId = lead.convertedCustomerId || null;
      let createdContactId = lead.convertedContactId || null;
      let createdOpportunityId = lead.convertedOpportunityId || null;

      if (dto.createCustomer !== false && !createdCustomerId) {
        const customerCode = `CUST-CRM-${Date.now().toString().slice(-6)}`;
        const [newCust] = await tx
          .insert(customers)
          .values({
            organizationId,
            customerCode,
            name: dto.customerName || lead.companyName || `${lead.firstName} ${lead.lastName || ''}`.trim(),
            email: lead.email || `${lead.leadNumber.toLowerCase()}@crm-lead.temp`,
            phone: lead.phone,
            status: 'ACTIVE',
          })
          .returning();
        createdCustomerId = newCust.id;
      }

      if (dto.createContact !== false && createdCustomerId && !createdContactId) {
        const [newContact] = await tx
          .insert(contacts)
          .values({
            organizationId,
            customerId: createdCustomerId,
            name: dto.contactName || `${lead.firstName} ${lead.lastName || ''}`.trim(),
            email: lead.email,
            phone: lead.phone,
            isPrimary: true,
          })
          .returning();
        createdContactId = newContact.id;
      }

      if (dto.createOpportunity !== false && !createdOpportunityId) {
        const oppNumber = `OPP-${Date.now().toString().slice(-6)}`;
        const [newOpp] = await tx
          .insert(opportunities)
          .values({
            organizationId,
            opportunityNumber: oppNumber,
            name: dto.opportunityName || `Deal: ${lead.title}`,
            leadId: lead.id,
            customerId: createdCustomerId,
            contactId: createdContactId,
            stage: 'QUALIFICATION',
            assignedToId: lead.assignedToId,
            expectedValue: dto.opportunityValue || lead.estimatedValue || 0,
            currency: lead.currency || 'USD',
            createdById,
          })
          .returning();
        createdOpportunityId = newOpp.id;
      }

      const [updatedLead] = await tx
        .update(leads)
        .set({
          status: 'WON',
          convertedCustomerId: createdCustomerId,
          convertedContactId: createdContactId,
          convertedOpportunityId: createdOpportunityId,
          updatedAt: new Date(),
        })
        .where(and(eq(leads.organizationId, organizationId), eq(leads.id, id)))
        .returning();

      return updatedLead;
    });

    return LeadMapper.toDto(result);
  }

  async delete(organizationId: string, id: string): Promise<void> {
    await this.getById(organizationId, id);
    await this.repository.delete(organizationId, id);
  }
}
