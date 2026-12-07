import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  Target,
  Briefcase,
  BarChart2,
  Trophy,
  Clock,
  Download,
  Plus,
  Calendar,
  ChevronDown,
  MoreHorizontal,
  Check,
  ArrowRight,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import {
  useCrmDashboard,
  useFollowups,
  useOpportunities,
  useCreateLead,
  useCreateOpportunity,
} from '../hooks/useCrm';
import { OpportunityStageBadge, FollowupPriorityBadge } from '../components/CrmBadges';
import { LeadModal } from '../components/LeadModal';
import { OpportunityModal } from '../components/OpportunityModal';
import { RequirePermission } from '@/components/common/RequirePermission';
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import type { CrmDashboardPeriod } from '../types/crm.types';
import {
  CRM_REPORTING_PERIOD_OPTIONS,
  DEFAULT_CRM_REPORTING_PERIOD,
  formatCrmCurrency,
  formatCrmOpportunityCloseDate,
  getCrmPeriodLabel,
  resolveCrmDashboardDataGates,
} from '../utils/crmDashboardHelpers';

const CHANNEL_COLORS = ['#7451A6', '#B4E65C', '#3B82F6', '#F59E0B', '#EC4899', '#10B981', '#6366F1'];

export const CrmDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();
  const [reportingPeriod, setReportingPeriod] = useState<CrmDashboardPeriod>(DEFAULT_CRM_REPORTING_PERIOD);
  const [periodMenuOpen, setPeriodMenuOpen] = useState(false);
  const [isLeadModalOpen, setIsLeadModalOpen] = useState(false);
  const [isOppModalOpen, setIsOppModalOpen] = useState(false);

  const canViewOpportunities = hasPermission('crm.opportunities.view');
  const canViewFollowups = hasPermission('crm.followups.view');
  const canCompleteFollowups = hasPermission('crm.followups.update');
  const dataGates = resolveCrmDashboardDataGates({
    canViewOpportunities,
    canViewFollowups,
  });

  const { data: metrics, isLoading, isError, error, refetch } = useCrmDashboard(reportingPeriod);
  const {
    data: followupsData,
    isLoading: followupsLoading,
    isError: followupsError,
    refetch: refetchFollowups,
    completeFollowup,
  } = useFollowups({ status: 'PENDING', limit: 5 }, { enabled: dataGates.enableFollowupsList });
  const {
    data: oppsData,
    isLoading: oppsLoading,
    isError: oppsError,
    refetch: refetchOpps,
  } = useOpportunities({ limit: 5 }, { enabled: dataGates.enableOpportunitiesList });
  const { createLead, isCreating: isCreatingLead } = useCreateLead();
  const { createOpportunity, isCreating: isCreatingOpp } = useCreateOpportunity();

  if (isLoading) {
    return (
      <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
        Loading CRM dashboard metrics...
      </div>
    );
  }

  if (isError) {
    return (
      <Card style={{ padding: '2rem', textAlign: 'center' }}>
        <h3 style={{ color: 'var(--danger)', marginBottom: '0.5rem' }}>Failed to Load CRM Dashboard</h3>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1rem', fontSize: '0.9rem' }}>
          {(error as any)?.message || 'An unexpected error occurred while fetching dashboard metrics.'}
        </p>
        <Button variant="primary" onClick={() => refetch()}>
          Retry
        </Button>
      </Card>
    );
  }

  const effectivePeriod: CrmDashboardPeriod = metrics?.period ?? reportingPeriod;
  const effectivePeriodLabel = getCrmPeriodLabel(effectivePeriod);

  const formatCurrency = (val: number | null | undefined, currency?: string) =>
    formatCrmCurrency(val, currency);

  const currencyBuckets = metrics?.pipelineValueByCurrency || [];
  const hasMixedCurrencies = Boolean(metrics?.hasMixedCurrencies || currencyBuckets.length > 1);
  const singleBucketCurrency = currencyBuckets.length === 1 ? currencyBuckets[0].currency : undefined;

  const formatBucketSummary = (kind: 'totalPipelineValue' | 'wonOpportunitiesValue') => {
    if (currencyBuckets.length === 0) return 'No opportunities';
    return currencyBuckets
      .map((bucket) => formatCurrency(bucket[kind], bucket.currency))
      .join(' • ');
  };

  const handleExportSummary = () => {
    if (!metrics) return;
    const rows: string[][] = [
      ['Metric', 'Value'],
      ['Reporting Period', effectivePeriodLabel],
      ['Total Leads', String(metrics.totalLeads)],
      ['New Leads', String(metrics.newLeads)],
      ['Qualified Leads', String(metrics.qualifiedLeads)],
      ['Total Opportunities', String(metrics.totalOpportunities)],
      ['Open Opportunities', String(metrics.openOpportunities)],
      [
        singleBucketCurrency
          ? `Total Pipeline Value (${singleBucketCurrency})`
          : 'Total Pipeline Value',
        metrics.totalPipelineValue === null
          ? 'Mixed currencies (see currency rows below)'
          : String(metrics.totalPipelineValue),
      ],
      [
        singleBucketCurrency
          ? `Won Opportunities Value (${singleBucketCurrency})`
          : 'Won Opportunities Value',
        metrics.wonOpportunitiesValue === null
          ? 'Mixed currencies (see currency rows below)'
          : String(metrics.wonOpportunitiesValue),
      ],
      ['Pending Follow-ups', String(metrics.pendingFollowupsCount)],
    ];
    for (const bucket of currencyBuckets) {
      rows.push([`Pipeline Value (${bucket.currency})`, String(bucket.totalPipelineValue)]);
      rows.push([`Won Opportunities Value (${bucket.currency})`, String(bucket.wonOpportunitiesValue)]);
    }
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `crm-summary-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const pendingFollowups = followupsData?.items || [];
  const recentOpportunities = oppsData?.items || [];
  const stageEntries = metrics?.stageDistribution ? Object.entries(metrics.stageDistribution) : [];
  const sourceEntries = metrics?.sourceDistribution ? Object.entries(metrics.sourceDistribution) : [];
  const totalLeads = metrics?.totalLeads ?? 0;

  const kpiCards = [
    {
      title: 'Total Leads',
      value: totalLeads,
      subtitle: `${metrics?.newLeads ?? 0} new (${effectivePeriodLabel.toLowerCase()})`,
      bg: 'var(--kpi-pink)',
      icon: Users,
      iconColor: '#9D4E65',
    },
    {
      title: 'Qualified Leads',
      value: metrics?.qualifiedLeads ?? 0,
      subtitle: 'Ready for your pipeline',
      bg: 'var(--kpi-yellow)',
      icon: Target,
      iconColor: '#A16207',
    },
    {
      title: 'Active Opportunities',
      value: metrics?.openOpportunities ?? 0,
      subtitle: `${metrics?.totalOpportunities ?? 0} total deals (${effectivePeriodLabel.toLowerCase()})`,
      bg: 'var(--kpi-blue)',
      icon: Briefcase,
      iconColor: '#2563EB',
    },
    {
      title: 'Total Pipeline Value',
      value: hasMixedCurrencies
        ? 'Mixed currencies'
        : formatCurrency(metrics?.totalPipelineValue, singleBucketCurrency),
      subtitle: hasMixedCurrencies
        ? formatBucketSummary('totalPipelineValue')
        : singleBucketCurrency
          ? `${singleBucketCurrency} across all deals`
          : 'Across all deals',
      bg: 'var(--kpi-lime)',
      icon: BarChart2,
      iconColor: '#4D7C0F',
    },
    {
      title: 'Won Deal Value',
      value: hasMixedCurrencies
        ? 'Mixed currencies'
        : formatCurrency(metrics?.wonOpportunitiesValue, singleBucketCurrency),
      subtitle: hasMixedCurrencies
        ? formatBucketSummary('wonOpportunitiesValue')
        : singleBucketCurrency
          ? `Closed-won (${singleBucketCurrency})`
          : 'Closed-won revenue',
      bg: 'var(--kpi-purple)',
      icon: Trophy,
      iconColor: '#7451A6',
    },
    {
      title: 'Pending Follow-ups',
      value: metrics?.pendingFollowupsCount ?? 0,
      subtitle:
        (metrics?.pendingFollowupsCount ?? 0) > 0
          ? `${metrics?.pendingFollowupsCount} tasks pending`
          : 'No follow-ups pending',
      bg: 'var(--kpi-lavender)',
      icon: Clock,
      iconColor: '#4F46E5',
    },
  ];

  // SVG Donut calculation
  const radius = 48;
  const circumference = 2 * Math.PI * radius;
  let cumulativeOffset = 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', maxWidth: '1440px', margin: '0 auto' }}>
      {/* Top CRM Command Center Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.45rem', fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>
            CRM Command Center
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem', marginTop: '0.2rem' }}>
            Pipeline velocity, lead qualification, and customer interaction analytics
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.4rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
            <button
              onClick={handleExportSummary}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.45rem 0.85rem',
                backgroundColor: 'var(--bg-secondary)',
                border: '1px solid var(--border-color)',
                borderRadius: '8px',
                fontSize: '0.82rem',
                fontWeight: 500,
                color: 'var(--text-primary)',
                cursor: 'pointer',
              }}
            >
              <Download size={14} color="var(--text-secondary)" />
              <span>Export</span>
            </button>

            <RequirePermission permission="crm.leads.create">
              <button
                onClick={() => setIsLeadModalOpen(true)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.45rem 0.9rem',
                  backgroundColor: '#202320',
                  border: '1px solid #202320',
                  borderRadius: '8px',
                  fontSize: '0.82rem',
                  fontWeight: 500,
                  color: '#FFFFFF',
                  cursor: 'pointer',
                }}
              >
                <Plus size={14} />
                <span>Add lead</span>
              </button>
            </RequirePermission>

            {/* Date-range Selector */}
            <div style={{ position: 'relative' }}>
              <button
                type="button"
                aria-expanded={periodMenuOpen}
                aria-haspopup="listbox"
                onClick={() => setPeriodMenuOpen((prev) => !prev)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.45rem 0.85rem',
                  backgroundColor: 'var(--bg-secondary)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '8px',
                  fontSize: '0.82rem',
                  fontWeight: 500,
                  color: 'var(--text-primary)',
                  cursor: 'pointer',
                }}
              >
                <Calendar size={14} color="var(--text-secondary)" />
                <span>{getCrmPeriodLabel(reportingPeriod)}</span>
                <ChevronDown size={13} color="var(--text-muted)" />
              </button>

              {periodMenuOpen && (
                <div
                  style={{
                    position: 'absolute',
                    right: 0,
                    top: '38px',
                    width: '150px',
                    backgroundColor: 'var(--bg-secondary)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px',
                    boxShadow: '0 8px 20px rgba(0,0,0,0.08)',
                    padding: '0.3rem',
                    zIndex: 30,
                  }}
                >
                  {CRM_REPORTING_PERIOD_OPTIONS.map((period) => (
                    <button
                      key={period.value}
                      type="button"
                      onClick={() => {
                        setReportingPeriod(period.value);
                        setPeriodMenuOpen(false);
                      }}
                      style={{
                        display: 'block',
                        width: '100%',
                        textAlign: 'left',
                        padding: '0.4rem 0.6rem',
                        border: 'none',
                        borderRadius: '6px',
                        backgroundColor: reportingPeriod === period.value ? 'var(--primary-light)' : 'transparent',
                        color: reportingPeriod === period.value ? 'var(--primary)' : 'var(--text-primary)',
                        fontSize: '0.8rem',
                        fontWeight: reportingPeriod === period.value ? 600 : 400,
                        cursor: 'pointer',
                      }}
                    >
                      {period.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
          <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
            Your customer relationships, at a glance
          </span>
        </div>
      </div>

      {/* 6 Compact Pastel KPI Cards */}
      <div className="crm-kpi-grid">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          const isTextMetric = typeof card.value === 'string' && card.value.includes('Mixed');
          return (
            <div
              key={card.title}
              style={{
                backgroundColor: card.bg,
                borderRadius: '12px',
                padding: '0.95rem 1.05rem',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                border: '1px solid rgba(0,0,0,0.03)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem' }}>
                <span style={{ fontSize: '0.76rem', fontWeight: 500, color: '#4A4A48' }}>{card.title}</span>
                <Icon size={14} color={card.iconColor} strokeWidth={1.9} />
              </div>

              <div
                style={{
                  fontSize: isTextMetric ? '1.1rem' : '1.55rem',
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  margin: '0.45rem 0 0.65rem 0',
                  lineHeight: 1.15,
                }}
              >
                {card.value}
              </div>

              <div
                style={{
                  borderTop: '1px solid rgba(0,0,0,0.06)',
                  paddingTop: '0.45rem',
                  fontSize: '0.7rem',
                  color: '#6B6A67',
                }}
              >
                {card.subtitle}
              </div>
            </div>
          );
        })}
      </div>

      {/* Multi-Currency Breakdown Strip (only shown when mixed currencies exist) */}
      {hasMixedCurrencies && currencyBuckets.length > 0 && (
        <div
          style={{
            backgroundColor: 'var(--bg-secondary)',
            border: '1px solid var(--border-color)',
            borderRadius: '12px',
            padding: '0.9rem 1.15rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.6rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)' }}>
              Mixed-Currency Pipeline Breakdown
            </span>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Values are separated by currency without FX conversion
            </span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem' }}>
            {currencyBuckets.map((bucket) => (
              <div
                key={bucket.currency}
                style={{
                  padding: '0.5rem 0.75rem',
                  borderRadius: '8px',
                  backgroundColor: 'var(--bg-primary)',
                  border: '1px solid var(--border-color)',
                  fontSize: '0.8rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.6rem',
                }}
              >
                <strong>{bucket.currency}</strong>
                <span style={{ color: 'var(--text-secondary)' }}>
                  Pipeline: {formatCurrency(bucket.totalPipelineValue, bucket.currency)}
                </span>
                <span style={{ color: 'var(--success)', fontWeight: 600 }}>
                  Won: {formatCurrency(bucket.wonOpportunitiesValue, bucket.currency)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Middle Row: Deal Stages Distribution & Lead Acquisition Channels */}
      <div className="crm-middle-grid">
        {/* Left: Deal Stages Distribution */}
        <div
          style={{
            backgroundColor: 'var(--bg-secondary)',
            border: '1px solid var(--border-color)',
            borderRadius: '14px',
            padding: '1.25rem 1.35rem',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            minWidth: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem' }}>
            <div>
              <h3 style={{ fontSize: '0.98rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                Deal Stages Distribution
              </h3>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                Pipeline progression across the sales funnel
              </p>
            </div>
            <span
              style={{
                fontSize: '0.72rem',
                fontWeight: 500,
                backgroundColor: 'var(--bg-card)',
                color: 'var(--text-secondary)',
                border: '1px solid var(--border-color)',
                padding: '0.2rem 0.6rem',
                borderRadius: '999px',
                whiteSpace: 'nowrap',
              }}
            >
              {metrics?.totalOpportunities ?? 0} opportunities
            </span>
          </div>

          <div style={{ margin: '1.25rem 0', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            {stageEntries.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                {stageEntries.map(([stage, count]) => {
                  const total = metrics?.totalOpportunities || 1;
                  const pct = Math.round((count / total) * 100);
                  const barColor =
                    stage === 'CLOSED_WON'
                      ? 'var(--success)'
                      : stage === 'CLOSED_LOST'
                      ? 'var(--danger)'
                      : 'var(--primary)';
                  return (
                    <div key={stage} style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                        <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                          {stage.replace('_', ' ')}
                        </span>
                        <span style={{ color: 'var(--text-muted)' }}>
                          {count} deal{count === 1 ? '' : 's'} ({pct}%)
                        </span>
                      </div>
                      <div
                        style={{
                          height: '7px',
                          backgroundColor: 'var(--bg-card)',
                          borderRadius: '999px',
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            height: '100%',
                            width: `${pct}%`,
                            backgroundColor: barColor,
                            borderRadius: '999px',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div
                style={{
                  position: 'relative',
                  padding: '2rem 1rem',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textAlign: 'center',
                }}
              >
                {/* Subtle horizontal guide lines */}
                <div
                  style={{
                    position: 'absolute',
                    inset: '0.5rem 0',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    pointerEvents: 'none',
                  }}
                >
                  {[0, 1, 2, 3].map((idx) => (
                    <div key={idx} style={{ borderTop: '1px solid #F1EFEA', width: '100%' }} />
                  ))}
                </div>

                <div
                  style={{
                    position: 'relative',
                    zIndex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                  }}
                >
                  <div
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '10px',
                      backgroundColor: 'var(--primary-light)',
                      color: 'var(--primary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginBottom: '0.65rem',
                    }}
                  >
                    <BarChart2 size={18} />
                  </div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                    Your pipeline starts here
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                    No opportunity stages recorded yet.
                  </div>
                  <RequirePermission permission="crm.opportunities.create">
                    <button
                      onClick={() => setIsOppModalOpen(true)}
                      style={{
                        marginTop: '0.65rem',
                        background: 'none',
                        border: 'none',
                        color: 'var(--primary)',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                      }}
                    >
                      <span>Create your first opportunity</span>
                      <ArrowRight size={13} />
                    </button>
                  </RequirePermission>
                </div>
              </div>
            )}
          </div>

          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', borderTop: '1px solid #F4F2EE', paddingTop: '0.65rem' }}>
            Opportunities move through your pipeline as deals progress.
          </div>
        </div>

        {/* Right: Lead Acquisition Channels */}
        <div
          style={{
            backgroundColor: 'var(--bg-secondary)',
            border: '1px solid var(--border-color)',
            borderRadius: '14px',
            padding: '1.25rem 1.35rem',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem' }}>
            <div>
              <h3 style={{ fontSize: '0.98rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                Lead Acquisition Channels
              </h3>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                Breakdown by origin / campaign
              </p>
            </div>
            <button
              onClick={() => navigate('/crm/leads')}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text-muted)',
                cursor: 'pointer',
                padding: '0.2rem',
              }}
              title="View leads by source"
            >
              <MoreHorizontal size={16} />
            </button>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '1.5rem',
              margin: '1.25rem 0',
              flexWrap: 'wrap',
              flex: 1,
            }}
          >
            {/* Donut Chart */}
            <div style={{ position: 'relative', width: '124px', height: '124px', flexShrink: 0 }}>
              <svg width="124" height="124" viewBox="0 0 124 124">
                <circle
                  cx="62"
                  cy="62"
                  r={radius}
                  fill="none"
                  stroke="#EAE4F4"
                  strokeWidth="12"
                />
                {totalLeads > 0 &&
                  sourceEntries.map(([source, count], idx) => {
                    const pct = count / totalLeads;
                    const dashLength = pct * circumference;
                    const dashOffset = -cumulativeOffset;
                    cumulativeOffset += dashLength;
                    return (
                      <circle
                        key={source}
                        cx="62"
                        cy="62"
                        r={radius}
                        fill="none"
                        stroke={CHANNEL_COLORS[idx % CHANNEL_COLORS.length]}
                        strokeWidth="12"
                        strokeDasharray={`${dashLength} ${circumference}`}
                        strokeDashoffset={dashOffset}
                        transform="rotate(-90 62 62)"
                      />
                    );
                  })}
              </svg>
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textAlign: 'center',
                }}
              >
                <span style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.1 }}>
                  {totalLeads}
                </span>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                  Total leads
                </span>
              </div>
            </div>

            {/* Channel Legend or Empty State */}
            {sourceEntries.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', flex: 1, minWidth: '140px' }}>
                {sourceEntries.map(([source, count], idx) => {
                  const pct = totalLeads ? Math.round((count / totalLeads) * 100) : 0;
                  return (
                    <div
                      key={source}
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.78rem' }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: 'var(--text-primary)' }}>
                        <span
                          style={{
                            width: '8px',
                            height: '8px',
                            borderRadius: '999px',
                            backgroundColor: CHANNEL_COLORS[idx % CHANNEL_COLORS.length],
                          }}
                        />
                        <span style={{ textTransform: 'capitalize' }}>{source.toLowerCase().replace('_', ' ')}</span>
                      </span>
                      <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>
                        {count} ({pct}%)
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ flex: 1, minWidth: '150px' }}>
                <div style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                  No sources to show
                </div>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem', lineHeight: 1.45 }}>
                  No lead sources recorded yet. Add leads to see your channel mix.
                </p>
              </div>
            )}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              fontSize: '0.72rem',
              color: 'var(--text-muted)',
              borderTop: '1px solid #F4F2EE',
              paddingTop: '0.65rem',
            }}
          >
            <span
              style={{
                width: '6px',
                height: '6px',
                borderRadius: '999px',
                backgroundColor: '#C4B5FD',
                display: 'inline-block',
              }}
            />
            <span>Channel insights will appear as your CRM grows.</span>
          </div>
        </div>
      </div>

      {/* Bottom Row: Recent Opportunities & Upcoming Follow-ups */}
      <div className="crm-bottom-grid">
        {/* Left: Recent Opportunities */}
        <div
          style={{
            backgroundColor: 'var(--bg-secondary)',
            border: '1px solid var(--border-color)',
            borderRadius: '14px',
            padding: '1.25rem 1.35rem',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            minWidth: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.9rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <h3 style={{ fontSize: '0.98rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                Recent Opportunities
              </h3>
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--text-secondary)',
                  padding: '0.1rem 0.5rem',
                  borderRadius: '999px',
                  border: '1px solid var(--border-color)',
                }}
              >
                {recentOpportunities.length}
              </span>
            </div>

            {canViewOpportunities && (
              <button
                type="button"
                onClick={() => navigate('/crm/opportunities')}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--primary)',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                }}
              >
                <span>View all</span>
                <ArrowRight size={13} />
              </button>
            )}
          </div>

          <div style={{ overflowX: 'auto', flex: 1 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ backgroundColor: 'var(--bg-card)', borderBottom: '1px solid var(--border-color)' }}>
                  <th style={{ padding: '0.55rem 0.75rem', fontSize: '0.68rem', fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.05em' }}>
                    OPPORTUNITY
                  </th>
                  <th style={{ padding: '0.55rem 0.75rem', fontSize: '0.68rem', fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.05em' }}>
                    STAGE
                  </th>
                  <th style={{ padding: '0.55rem 0.75rem', fontSize: '0.68rem', fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.05em' }}>
                    VALUE
                  </th>
                  <th style={{ padding: '0.55rem 0.75rem', fontSize: '0.68rem', fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.05em' }}>
                    CLOSE DATE
                  </th>
                </tr>
              </thead>
              <tbody>
                {!canViewOpportunities ? (
                  <tr>
                    <td colSpan={4} style={{ padding: '1.5rem 0.75rem', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      Recent opportunities require <code>crm.opportunities.view</code> permission.
                    </td>
                  </tr>
                ) : oppsError ? (
                  <tr>
                    <td colSpan={4} style={{ padding: '1.5rem 0.75rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.82rem', color: 'var(--danger)' }}>
                          Failed to load recent opportunities.
                        </span>
                        <Button size="sm" variant="secondary" onClick={() => refetchOpps()}>
                          Retry
                        </Button>
                      </div>
                    </td>
                  </tr>
                ) : oppsLoading ? (
                  <tr>
                    <td colSpan={4} style={{ padding: '1.5rem 0.75rem', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      Loading opportunities...
                    </td>
                  </tr>
                ) : recentOpportunities.length > 0 ? (
                  recentOpportunities.map((opp) => (
                    <tr
                      key={opp.id}
                      style={{ borderBottom: '1px solid #F4F2EE' }}
                    >
                      <td style={{ padding: '0.7rem 0.75rem', fontSize: '0.83rem', fontWeight: 600 }}>
                        <button
                          type="button"
                          onClick={() => navigate('/crm/opportunities')}
                          style={{
                            background: 'none',
                            border: 'none',
                            padding: 0,
                            font: 'inherit',
                            fontWeight: 600,
                            color: 'var(--text-primary)',
                            cursor: 'pointer',
                            textAlign: 'left',
                          }}
                        >
                          {opp.name}
                        </button>
                      </td>
                      <td style={{ padding: '0.7rem 0.75rem' }}>
                        <OpportunityStageBadge stage={opp.stage} />
                      </td>
                      <td style={{ padding: '0.7rem 0.75rem', fontSize: '0.83rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                        {formatCurrency(opp.expectedValue, opp.currency)}
                      </td>
                      <td style={{ padding: '0.7rem 0.75rem', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {formatCrmOpportunityCloseDate(opp.expectedCloseDate)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} style={{ padding: '1.5rem 0.75rem' }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: '1rem',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                          <div
                            style={{
                              width: '36px',
                              height: '36px',
                              borderRadius: '10px',
                              backgroundColor: 'var(--primary-light)',
                              color: 'var(--primary)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                            }}
                          >
                            <Briefcase size={16} />
                          </div>
                          <div>
                            <div style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                              Make room for your next big deal
                            </div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                              Create an opportunity and keep every deal in view.
                            </div>
                          </div>
                        </div>

                        <RequirePermission permission="crm.opportunities.create">
                          <button
                            onClick={() => setIsOppModalOpen(true)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              padding: '0.45rem 0.85rem',
                              backgroundColor: 'var(--bg-secondary)',
                              border: '1px solid var(--border-color)',
                              borderRadius: '8px',
                              fontSize: '0.78rem',
                              fontWeight: 500,
                              color: 'var(--text-primary)',
                              cursor: 'pointer',
                            }}
                          >
                            <Plus size={13} />
                            <span>Create opportunity</span>
                          </button>
                        </RequirePermission>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: '0.72rem',
              color: 'var(--text-muted)',
              borderTop: '1px solid #F4F2EE',
              paddingTop: '0.65rem',
              marginTop: '0.5rem',
            }}
          >
            <span>Showing {recentOpportunities.length} opportunities</span>
            <span>Keep your pipeline moving forward</span>
          </div>
        </div>

        {/* Right: Upcoming Follow-ups */}
        <div
          style={{
            backgroundColor: 'var(--bg-secondary)',
            border: '1px solid var(--border-color)',
            borderRadius: '14px',
            padding: '1.25rem 1.35rem',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            minWidth: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.9rem' }}>
            <h3 style={{ fontSize: '0.98rem', fontWeight: 600, color: 'var(--text-primary)' }}>
              Upcoming Follow-ups
            </h3>
            {canViewFollowups && (
              <button
                type="button"
                onClick={() => navigate('/crm/followups')}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--primary)',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Manage follow-ups
              </button>
            )}
          </div>

          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            {!canViewFollowups ? (
              <div style={{ padding: '1.5rem 0.5rem', fontSize: '0.82rem', color: 'var(--text-muted)', textAlign: 'center' }}>
                Upcoming follow-ups require <code>crm.followups.view</code> permission.
              </div>
            ) : followupsError ? (
              <div style={{ padding: '1.25rem 0.5rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.6rem' }}>
                <span style={{ fontSize: '0.82rem', color: 'var(--danger)' }}>
                  Failed to load upcoming follow-ups.
                </span>
                <Button size="sm" variant="secondary" onClick={() => refetchFollowups()}>
                  Retry
                </Button>
              </div>
            ) : followupsLoading ? (
              <div style={{ padding: '1.5rem 0.5rem', fontSize: '0.82rem', color: 'var(--text-muted)', textAlign: 'center' }}>
                Loading follow-ups...
              </div>
            ) : pendingFollowups.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                {pendingFollowups.map((f) => (
                  <div
                    key={f.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.65rem 0.75rem',
                      backgroundColor: 'var(--bg-card)',
                      borderRadius: '10px',
                      border: '1px solid var(--border-color)',
                      gap: '0.5rem',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: '0.83rem',
                          fontWeight: 600,
                          color: 'var(--text-primary)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {f.title}
                      </div>
                      <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                        Due: {new Date(f.scheduledAt).toLocaleString()}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0 }}>
                      <FollowupPriorityBadge priority={f.priority} />
                      {canCompleteFollowups && (
                        <button
                          type="button"
                          onClick={() => completeFollowup(f.id)}
                          title="Mark completed"
                          aria-label={`Mark ${f.title} completed`}
                          style={{
                            width: '26px',
                            height: '26px',
                            borderRadius: '6px',
                            backgroundColor: 'var(--bg-secondary)',
                            border: '1px solid var(--border-color)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'var(--success)',
                            cursor: 'pointer',
                          }}
                        >
                          <Check size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div
                style={{
                  padding: '2rem 1rem',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textAlign: 'center',
                }}
              >
                <div
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '999px',
                    backgroundColor: 'var(--success-light)',
                    color: 'var(--success)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: '0.65rem',
                  }}
                >
                  <Check size={17} strokeWidth={2.5} />
                </div>
                <div style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                  You&apos;re all caught up
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                  No pending follow-ups. Your next steps will appear here.
                </div>
              </div>
            )}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              fontSize: '0.72rem',
              color: 'var(--text-muted)',
              borderTop: '1px solid #F4F2EE',
              paddingTop: '0.65rem',
              marginTop: '0.5rem',
            }}
          >
            <Clock size={12} />
            <span>Stay on top of every customer conversation.</span>
          </div>
        </div>
      </div>

      {/* Bottom Workspace Footer */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: '0.72rem',
          color: 'var(--text-muted)',
          paddingTop: '0.35rem',
        }}
      >
        <span>Enterprise workspace / CRM overview</span>
        <span>Reporting period: {effectivePeriodLabel}</span>
      </div>

      {/* Inline Quick Create Modals */}
      <LeadModal
        isOpen={isLeadModalOpen}
        onClose={() => setIsLeadModalOpen(false)}
        onSubmit={async (data) => {
          await createLead(data);
        }}
        isLoading={isCreatingLead}
      />

      <OpportunityModal
        isOpen={isOppModalOpen}
        onClose={() => setIsOppModalOpen(false)}
        onSubmit={async (data) => {
          await createOpportunity(data);
        }}
        isLoading={isCreatingOpp}
      />
    </div>
  );
};
