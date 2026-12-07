export type CrmDashboardPeriod = 'all' | 'month' | '30d' | 'quarter';

export interface CRMPipelineCurrencySummary {
  currency: string;
  totalPipelineValue: number;
  wonOpportunitiesValue: number;
}

export interface CRMDashboardMetrics {
  period: CrmDashboardPeriod;
  totalLeads: number;
  newLeads: number;
  qualifiedLeads: number;
  totalOpportunities: number;
  openOpportunities: number;
  totalPipelineValue: number | null;
  wonOpportunitiesValue: number | null;
  hasMixedCurrencies: boolean;
  pipelineValueByCurrency: CRMPipelineCurrencySummary[];
  pendingFollowupsCount: number;
  stageDistribution: Record<string, number>;
  sourceDistribution: Record<string, number>;
}
