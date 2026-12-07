import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const crmTypesPath = path.resolve(__dirname, '../../client/src/features/crm/types/crm.types.ts');
const crmDashboardPagePath = path.resolve(
  __dirname,
  '../../client/src/features/crm/pages/CrmDashboardPage.tsx'
);

const crmHelpersPath = path.resolve(
  __dirname,
  '../../client/src/features/crm/utils/crmDashboardHelpers.ts'
);

describe('UX-2B Step 2 — CRM Dashboard Frontend Currency & Nullability Compatibility', () => {
  it('Defines nullable scalar fields and currency breakdown fields on CRMDashboardMetrics', () => {
    const typesSrc = fs.readFileSync(crmTypesPath, 'utf8');
    assert.match(typesSrc, /export type CrmDashboardPeriod = 'all' \| 'month' \| '30d' \| 'quarter';/);
    assert.match(typesSrc, /totalPipelineValue:\s*number \| null;/);
    assert.match(typesSrc, /wonOpportunitiesValue:\s*number \| null;/);
    assert.match(typesSrc, /hasMixedCurrencies\?:\s*boolean;/);
    assert.match(typesSrc, /pipelineValueByCurrency\?:\s*CRMPipelineCurrencySummary\[\];/);
  });

  it('Guards null scalar formatting, avoids hardcoding USD on unknown currency, renders mixed breakdown, and wires period in UX-2D', () => {
    const pageSrc = fs.readFileSync(crmDashboardPagePath, 'utf8');
    const helpersSrc = fs.readFileSync(crmHelpersPath, 'utf8');

    // Never forwards null directly into Intl USD formatting
    assert.match(helpersSrc, /export function formatCrmCurrency\(\s*val: number \| null \| undefined,\s*currency\?: string \| null\s*\)/);
    assert.match(helpersSrc, /if \(val === null \|\| val === undefined \|\| !Number\.isFinite\(val\)\)\s*\{\s*return '—';\s*\}/);
    assert.match(
      helpersSrc,
      /if \(!normalized \|\| normalized === 'UNKNOWN'\)\s*\{\s*return normalized === 'UNKNOWN' \? `\$\{formattedNum\} UNKNOWN` : formattedNum;\s*\}/
    );
    assert.match(pageSrc, /formatCrmCurrency\(val, currency\)/);

    // Mixed currency KPI fallback & breakdown section
    assert.match(pageSrc, /Mixed currencies/);
    assert.match(pageSrc, /Mixed-Currency Pipeline Breakdown/);
    assert.match(pageSrc, /singleBucketCurrency/);

    // CSV export must never serialize null as $0 or hardcode USD for mixed currencies
    assert.match(pageSrc, /Mixed currencies \(see currency rows below\)/);

    // Reporting period dropdown is wired to useCrmDashboard(reportingPeriod)
    assert.match(pageSrc, /useCrmDashboard\(reportingPeriod\)/);
  });
});
