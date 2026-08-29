export interface CRMDashboardMetrics {
  totalLeads: number;
  newLeads: number;
  qualifiedLeads: number;
  totalOpportunities: number;
  openOpportunities: number;
  totalPipelineValue: number;
  wonOpportunitiesValue: number;
  pendingFollowupsCount: number;
  stageDistribution: Record<string, number>;
  sourceDistribution: Record<string, number>;
}
