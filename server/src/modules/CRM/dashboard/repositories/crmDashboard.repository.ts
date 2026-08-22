import { db } from '../../../../database/db';
import { leads } from '../../../../database/schema/leads';
import { opportunities } from '../../../../database/schema/opportunities';
import { followups } from '../../../../database/schema/followups';
import { eq, and, count, sum } from 'drizzle-orm';
import { CRMDashboardMetrics } from '../types/crmDashboard.types';

export class CRMDashboardRepository {
  async getMetrics(organizationId: string): Promise<CRMDashboardMetrics> {
    const [totalLeadsRes] = await db
      .select({ count: count() })
      .from(leads)
      .where(eq(leads.organizationId, organizationId));

    const [newLeadsRes] = await db
      .select({ count: count() })
      .from(leads)
      .where(and(eq(leads.organizationId, organizationId), eq(leads.status, 'NEW')));

    const [qualifiedLeadsRes] = await db
      .select({ count: count() })
      .from(leads)
      .where(and(eq(leads.organizationId, organizationId), eq(leads.status, 'QUALIFIED')));

    const [totalOppRes] = await db
      .select({ count: count() })
      .from(opportunities)
      .where(eq(opportunities.organizationId, organizationId));

    const [pipelineValRes] = await db
      .select({ total: sum(opportunities.expectedValue) })
      .from(opportunities)
      .where(eq(opportunities.organizationId, organizationId));

    const [wonValRes] = await db
      .select({ total: sum(opportunities.expectedValue) })
      .from(opportunities)
      .where(and(eq(opportunities.organizationId, organizationId), eq(opportunities.stage, 'CLOSED_WON')));

    const [pendingFolRes] = await db
      .select({ count: count() })
      .from(followups)
      .where(and(eq(followups.organizationId, organizationId), eq(followups.status, 'PENDING')));

    const allLeads = await db.select({ source: leads.source, status: leads.status }).from(leads).where(eq(leads.organizationId, organizationId));
    const allOpps = await db.select({ stage: opportunities.stage }).from(opportunities).where(eq(opportunities.organizationId, organizationId));

    const stageDistribution: Record<string, number> = {};
    allOpps.forEach((o) => {
      stageDistribution[o.stage] = (stageDistribution[o.stage] || 0) + 1;
    });

    const sourceDistribution: Record<string, number> = {};
    allLeads.forEach((l) => {
      sourceDistribution[l.source] = (sourceDistribution[l.source] || 0) + 1;
    });

    const openOppsCount = allOpps.filter((o) => o.stage !== 'CLOSED_WON' && o.stage !== 'CLOSED_LOST').length;

    return {
      totalLeads: Number(totalLeadsRes?.count || 0),
      newLeads: Number(newLeadsRes?.count || 0),
      qualifiedLeads: Number(qualifiedLeadsRes?.count || 0),
      totalOpportunities: Number(totalOppRes?.count || 0),
      openOpportunities: openOppsCount,
      totalPipelineValue: Number(pipelineValRes?.total || 0),
      wonOpportunitiesValue: Number(wonValRes?.total || 0),
      pendingFollowupsCount: Number(pendingFolRes?.count || 0),
      stageDistribution,
      sourceDistribution,
    };
  }
}
