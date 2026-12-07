export type LeadStatus = 'NEW' | 'CONTACTED' | 'QUALIFIED' | 'PROPOSAL' | 'WON' | 'LOST';

export type LeadSource =
  | 'WEBSITE'
  | 'WHATSAPP'
  | 'REFERRAL'
  | 'FACEBOOK'
  | 'INSTAGRAM'
  | 'GOOGLE_ADS'
  | 'EMAIL'
  | 'COLD_CALL'
  | 'EXHIBITION'
  | 'OTHER';

export interface Lead {
  id: string;
  organizationId: string;
  leadNumber: string;
  title: string;
  firstName: string;
  lastName?: string | null;
  companyName?: string | null;
  email?: string | null;
  phone?: string | null;
  source: LeadSource;
  status: LeadStatus;
  assignedToId?: string | null;
  estimatedValue: number;
  currency: string;
  description?: string | null;
  requirementDetails?: string | null;
  expectedCloseDate?: string | null;
  convertedCustomerId?: string | null;
  convertedContactId?: string | null;
  convertedOpportunityId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateLeadInput {
  title: string;
  firstName: string;
  lastName?: string;
  companyName?: string;
  email?: string;
  phone?: string;
  source?: LeadSource;
  status?: LeadStatus;
  estimatedValue?: number;
  currency?: string;
  description?: string;
  requirementDetails?: string;
  expectedCloseDate?: string;
  assignedToId?: string;
}

export interface UpdateLeadInput extends Partial<CreateLeadInput> {
  id: string;
}

export interface ConvertLeadInput {
  createCustomer?: boolean;
  customerName?: string;
  createContact?: boolean;
  contactName?: string;
  createOpportunity?: boolean;
  opportunityName?: string;
  opportunityValue?: number;
}

export interface ConvertLeadResult {
  leadId: string;
  customerId?: string;
  contactId?: string;
  opportunityId?: string;
  status: LeadStatus;
}

// Opportunities
export type OpportunityStage =
  | 'QUALIFICATION'
  | 'PROPOSAL'
  | 'NEGOTIATION'
  | 'CLOSED_WON'
  | 'CLOSED_LOST';

export interface Opportunity {
  id: string;
  organizationId: string;
  opportunityNumber: string;
  name: string;
  leadId?: string | null;
  customerId?: string | null;
  contactId?: string | null;
  stage: OpportunityStage;
  assignedToId?: string | null;
  expectedValue: number;
  probability: number;
  currency: string;
  expectedCloseDate?: string | null;
  description?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateOpportunityInput {
  name: string;
  leadId?: string;
  customerId?: string;
  contactId?: string;
  stage?: OpportunityStage;
  expectedValue?: number;
  probability?: number;
  currency?: string;
  expectedCloseDate?: string;
  description?: string;
  assignedToId?: string;
}

export interface UpdateOpportunityInput extends Partial<CreateOpportunityInput> {
  id: string;
}

// Contacts
export interface Contact {
  id: string;
  organizationId: string;
  customerId: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  roleTitle?: string | null;
  department?: string | null;
  isPrimary: boolean;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateContactInput {
  customerId: string;
  name: string;
  email?: string;
  phone?: string;
  roleTitle?: string;
  department?: string;
  isPrimary?: boolean;
  notes?: string;
}

export interface UpdateContactInput extends Partial<CreateContactInput> {
  id: string;
}

// Activities
export type ActivityType =
  | 'CALL'
  | 'MEETING'
  | 'EMAIL'
  | 'WHATSAPP'
  | 'NOTE'
  | 'DEMO'
  | 'SITE_VISIT';

export interface Activity {
  id: string;
  organizationId: string;
  type: ActivityType;
  subject: string;
  description?: string | null;
  leadId?: string | null;
  opportunityId?: string | null;
  customerId?: string | null;
  contactId?: string | null;
  performedById?: string | null;
  activityDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateActivityInput {
  type: ActivityType;
  subject: string;
  description?: string;
  leadId?: string;
  opportunityId?: string;
  customerId?: string;
  contactId?: string;
  activityDate?: string;
}

export interface UpdateActivityInput extends Partial<CreateActivityInput> {
  id: string;
}

// Follow-ups
export type FollowupStatus = 'PENDING' | 'COMPLETED' | 'CANCELLED';
export type FollowupPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export interface Followup {
  id: string;
  organizationId: string;
  title: string;
  notes?: string | null;
  scheduledAt: string;
  status: FollowupStatus;
  priority: FollowupPriority;
  leadId?: string | null;
  opportunityId?: string | null;
  customerId?: string | null;
  assignedToId?: string | null;
  completedById?: string | null;
  completedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateFollowupInput {
  title: string;
  notes?: string;
  scheduledAt: string;
  priority?: FollowupPriority;
  leadId?: string;
  opportunityId?: string;
  customerId?: string;
  assignedToId?: string;
}

export interface UpdateFollowupInput extends Partial<CreateFollowupInput> {
  id: string;
  status?: FollowupStatus;
}

// Dashboard
export type CrmDashboardPeriod = 'all' | 'month' | '30d' | 'quarter';

export interface CRMPipelineCurrencySummary {
  currency: string;
  totalPipelineValue: number;
  wonOpportunitiesValue: number;
}

export interface CRMDashboardMetrics {
  period?: CrmDashboardPeriod;
  totalLeads: number;
  newLeads: number;
  qualifiedLeads: number;
  totalOpportunities: number;
  openOpportunities: number;
  totalPipelineValue: number | null;
  wonOpportunitiesValue: number | null;
  hasMixedCurrencies?: boolean;
  pipelineValueByCurrency?: CRMPipelineCurrencySummary[];
  pendingFollowupsCount: number;
  stageDistribution: Record<string, number>;
  sourceDistribution: Record<string, number>;
}
