import { and, eq, gte, lte, sql } from 'drizzle-orm';
import { db } from '../../../../database/db';
import { followups, leads, opportunities } from '../../../../database/schema';
import {
  CRMDashboardMetrics,
  CrmDashboardPeriod,
  CRMPipelineCurrencySummary,
} from '../types/crmDashboard.types';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface CRMDashboardQueryOptions {
  period?: CrmDashboardPeriod;
  now?: Date;
}

export function resolveCrmPeriodBounds(
  period: CrmDashboardPeriod,
  now: Date
): { start: Date; end: Date } | null {
  if (period === 'all') {
    return null;
  }

  const end = new Date(now.getTime());
  if (period === '30d') {
    return {
      start: new Date(now.getTime() - 30 * MS_PER_DAY),
      end,
    };
  }

  if (period === 'month') {
    return {
      start: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0)),
      end,
    };
  }

  // 'quarter'
  const quarterStartMonth = Math.floor(now.getUTCMonth() / 3) * 3;
  return {
    start: new Date(Date.UTC(now.getUTCFullYear(), quarterStartMonth, 1, 0, 0, 0, 0)),
    end,
  };
}

export class CRMDashboardRepository {
  async getMetrics(
    organizationId: string,
    options: CRMDashboardQueryOptions = {}
  ): Promise<CRMDashboardMetrics> {
    const period: CrmDashboardPeriod = options.period ?? 'all';
    const now = options.now ? new Date(options.now.getTime()) : new Date();
    const bounds = resolveCrmPeriodBounds(period, now);

    const leadsConditions = [eq(leads.organizationId, organizationId)];
    const oppsConditions = [eq(opportunities.organizationId, organizationId)];

    if (bounds) {
      leadsConditions.push(gte(leads.createdAt, bounds.start), lte(leads.createdAt, bounds.end));
      oppsConditions.push(
        gte(opportunities.createdAt, bounds.start),
        lte(opportunities.createdAt, bounds.end)
      );
    }

    const normalizedCurrencyExpr = sql<string>`
      CASE
        WHEN ${opportunities.currency} IS NULL
          OR TRIM(${opportunities.currency}) = ''
          OR UPPER(TRIM(${opportunities.currency})) !~ '^[A-Z]{3}$'
          THEN 'UNKNOWN'
        ELSE UPPER(TRIM(${opportunities.currency}))
      END
    `;

    const [leadGroups, oppGroups, [pendingFolRes]] = await Promise.all([
      db
        .select({
          source: leads.source,
          status: leads.status,
          count: sql<number>`count(*)::int`,
        })
        .from(leads)
        .where(and(...leadsConditions))
        .groupBy(leads.source, leads.status),

      db
        .select({
          stage: opportunities.stage,
          currency: normalizedCurrencyExpr,
          count: sql<number>`count(*)::int`,
          totalValue: sql<number>`COALESCE(SUM(${opportunities.expectedValue}), 0)::double precision`,
        })
        .from(opportunities)
        .where(and(...oppsConditions))
        .groupBy(opportunities.stage, normalizedCurrencyExpr),

      db
        .select({
          count: sql<number>`count(*)::int`,
        })
        .from(followups)
        .where(and(eq(followups.organizationId, organizationId), eq(followups.status, 'PENDING'))),
    ]);

    let totalLeads = 0;
    let newLeads = 0;
    let qualifiedLeads = 0;
    const sourceDistribution: Record<string, number> = {};

    for (const row of leadGroups) {
      const cnt = Number(row.count || 0);
      totalLeads += cnt;
      if (row.status === 'NEW') {
        newLeads += cnt;
      } else if (row.status === 'QUALIFIED') {
        qualifiedLeads += cnt;
      }
      sourceDistribution[row.source] = (sourceDistribution[row.source] || 0) + cnt;
    }

    let totalOpportunities = 0;
    let openOpportunities = 0;
    const stageDistribution: Record<string, number> = {};
    const currencyBuckets = new Map<
      string,
      { totalPipelineValue: number; wonOpportunitiesValue: number }
    >();

    for (const row of oppGroups) {
      const cnt = Number(row.count || 0);
      const val = Number(row.totalValue || 0);
      const currency = String(row.currency || 'UNKNOWN');

      totalOpportunities += cnt;
      if (row.stage !== 'CLOSED_WON' && row.stage !== 'CLOSED_LOST') {
        openOpportunities += cnt;
      }
      stageDistribution[row.stage] = (stageDistribution[row.stage] || 0) + cnt;

      const existing = currencyBuckets.get(currency) ?? {
        totalPipelineValue: 0,
        wonOpportunitiesValue: 0,
      };
      existing.totalPipelineValue += val;
      if (row.stage === 'CLOSED_WON') {
        existing.wonOpportunitiesValue += val;
      }
      currencyBuckets.set(currency, existing);
    }

    const pipelineValueByCurrency: CRMPipelineCurrencySummary[] = Array.from(
      currencyBuckets.entries()
    )
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([currency, totals]) => ({
        currency,
        totalPipelineValue: totals.totalPipelineValue,
        wonOpportunitiesValue: totals.wonOpportunitiesValue,
      }));

    const hasMixedCurrencies = pipelineValueByCurrency.length > 1;
    const totalPipelineValue =
      pipelineValueByCurrency.length === 0
        ? 0
        : pipelineValueByCurrency.length === 1
          ? pipelineValueByCurrency[0].totalPipelineValue
          : null;
    const wonOpportunitiesValue =
      pipelineValueByCurrency.length === 0
        ? 0
        : pipelineValueByCurrency.length === 1
          ? pipelineValueByCurrency[0].wonOpportunitiesValue
          : null;

    return {
      period,
      totalLeads,
      newLeads,
      qualifiedLeads,
      totalOpportunities,
      openOpportunities,
      totalPipelineValue,
      wonOpportunitiesValue,
      hasMixedCurrencies,
      pipelineValueByCurrency,
      pendingFollowupsCount: Number(pendingFolRes?.count || 0),
      stageDistribution,
      sourceDistribution,
    };
  }
}
