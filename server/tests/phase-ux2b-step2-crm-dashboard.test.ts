import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'node:http';
import { eq, inArray } from 'drizzle-orm';
import { createApp } from '../src/app';
import { db } from '../src/database/db';
import {
  users,
  organizations,
  organizationMemberships,
  organizationMembershipRoles,
  roles,
  organizationSubscriptions,
  organizationEntitlements,
  platformAuditLogs,
  platformGlobalAuditLogs,
  leads,
  opportunities,
  followups,
} from '../src/database/schema';
import {
  CRMDashboardRepository,
  resolveCrmPeriodBounds,
} from '../src/modules/CRM/dashboard/repositories/crmDashboard.repository';

describe('UX-2B Step 2 — CRM Dashboard Optimization & Safe Currency Display', () => {
  let appServer: Server;
  let baseUrl = '';
  const repository = new CRMDashboardRepository();

  const createdUserIds: string[] = [];
  const createdOrgIds: string[] = [];

  let ownerUserId = '';
  let ownerToken = '';
  let restrictedUserId = '';
  let restrictedToken = '';

  let orgEmptyId = '';
  let orgSingleCurrencyId = '';
  let orgMixedCurrencyId = '';
  let orgMalformedCurrencyId = '';
  let orgOtherTenantId = '';
  let orgBoundaryId = '';
  let orgHttpPeriodId = '';

  async function registerAndLogin(prefix: string) {
    const email = `ux2b2_${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}@tarunaerp.com`;
    const password = 'Password123!';

    const reg = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, firstName: 'UX2B2', lastName: prefix }),
    });
    assert.equal(reg.status, 201, `Register failed for ${prefix}`);
    const userId = ((await reg.json()) as any).data.id as string;
    createdUserIds.push(userId);

    const login = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    assert.equal(login.status, 200, `Login failed for ${prefix}`);
    const token = ((await login.json()) as any).data.accessToken as string;

    return { userId, token };
  }

  async function createOrg(name: string): Promise<string> {
    const slug = `ux2b2-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    const res = await fetch(`${baseUrl}/api/v1/organizations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({ name, slug }),
    });
    assert.equal(res.status, 201, `Create org failed for ${name}`);
    const orgId = ((await res.json()) as any).data.id as string;
    createdOrgIds.push(orgId);
    return orgId;
  }

  async function getDashboard(orgId: string, token: string, query = '', pathSuffix = '') {
    const res = await fetch(`${baseUrl}/api/v1/crm/dashboard${pathSuffix}${query}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'x-organization-id': orgId,
      },
    });
    const body = (await res.json()) as any;
    return { status: res.status, body };
  }

  before(async () => {
    const app = createApp();
    appServer = await new Promise<Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const addr = appServer.address();
    assert.ok(addr && typeof addr === 'object');
    baseUrl = `http://127.0.0.1:${addr.port}`;

    const owner = await registerAndLogin('owner');
    ownerUserId = owner.userId;
    ownerToken = owner.token;

    const restricted = await registerAndLogin('restricted');
    restrictedUserId = restricted.userId;
    restrictedToken = restricted.token;

    // 1. Empty org
    orgEmptyId = await createOrg('UX2B2 Empty CRM');

    // Give restricted user a role with zero permissions inside orgEmptyId
    const [noPermsRole] = await db
      .insert(roles)
      .values({
        organizationId: orgEmptyId,
        name: 'Restricted Viewer',
        slug: 'ux2b2_no_crm_dash',
        isSystem: false,
      })
      .returning();
    const [membership] = await db
      .insert(organizationMemberships)
      .values({
        organizationId: orgEmptyId,
        userId: restrictedUserId,
        status: 'ACTIVE',
      })
      .returning();
    await db.insert(organizationMembershipRoles).values({
      membershipId: membership.id,
      roleId: noPermsRole.id,
    });

    // 2. Single-currency org (mixed case + whitespace ' inr ' -> normalized 'INR')
    orgSingleCurrencyId = await createOrg('UX2B2 Single Currency CRM');
    await db.insert(leads).values([
      {
        organizationId: orgSingleCurrencyId,
        leadNumber: 'UX2B2-LD-1',
        title: 'Lead 1',
        firstName: 'Asha',
        source: 'WEBSITE',
        status: 'NEW',
        currency: ' inr ',
        createdById: ownerUserId,
      },
      {
        organizationId: orgSingleCurrencyId,
        leadNumber: 'UX2B2-LD-2',
        title: 'Lead 2',
        firstName: 'Bala',
        source: 'REFERRAL',
        status: 'QUALIFIED',
        currency: 'INR',
        createdById: ownerUserId,
      },
    ]);
    await db.insert(opportunities).values([
      {
        organizationId: orgSingleCurrencyId,
        opportunityNumber: 'UX2B2-OP-1',
        name: 'Open Opp',
        stage: 'PROPOSAL',
        expectedValue: 15000,
        currency: ' inr ',
        createdById: ownerUserId,
      },
      {
        organizationId: orgSingleCurrencyId,
        opportunityNumber: 'UX2B2-OP-2',
        name: 'Won Opp',
        stage: 'CLOSED_WON',
        expectedValue: 40000,
        currency: 'INR',
        createdById: ownerUserId,
      },
      {
        organizationId: orgSingleCurrencyId,
        opportunityNumber: 'UX2B2-OP-3',
        name: 'Lost Opp',
        stage: 'CLOSED_LOST',
        expectedValue: 5000,
        currency: 'INR',
        createdById: ownerUserId,
      },
    ]);
    await db.insert(followups).values([
      {
        organizationId: orgSingleCurrencyId,
        title: 'Pending FU 1',
        scheduledAt: new Date(Date.now() + 86400_000),
        status: 'PENDING',
        createdById: ownerUserId,
      },
      {
        organizationId: orgSingleCurrencyId,
        title: 'Completed FU',
        scheduledAt: new Date(Date.now() - 86400_000),
        status: 'COMPLETED',
        createdById: ownerUserId,
      },
    ]);

    // 3. Mixed-currency org (USD + INR + EUR)
    orgMixedCurrencyId = await createOrg('UX2B2 Mixed Currency CRM');
    await db.insert(opportunities).values([
      {
        organizationId: orgMixedCurrencyId,
        opportunityNumber: 'UX2B2-MX-1',
        name: 'USD Open',
        stage: 'NEGOTIATION',
        expectedValue: 12000,
        currency: 'usd',
        createdById: ownerUserId,
      },
      {
        organizationId: orgMixedCurrencyId,
        opportunityNumber: 'UX2B2-MX-2',
        name: 'USD Won',
        stage: 'CLOSED_WON',
        expectedValue: 8000,
        currency: 'USD',
        createdById: ownerUserId,
      },
      {
        organizationId: orgMixedCurrencyId,
        opportunityNumber: 'UX2B2-MX-3',
        name: 'INR Open',
        stage: 'QUALIFICATION',
        expectedValue: 250000,
        currency: 'INR',
        createdById: ownerUserId,
      },
    ]);

    // 4. Blank & malformed currency org -> maps explicitly to UNKNOWN (never USD)
    orgMalformedCurrencyId = await createOrg('UX2B2 Malformed Currency CRM');
    await db.insert(opportunities).values([
      {
        organizationId: orgMalformedCurrencyId,
        opportunityNumber: 'UX2B2-MF-1',
        name: 'Blank currency',
        stage: 'PROPOSAL',
        expectedValue: 1000,
        currency: '   ',
        createdById: ownerUserId,
      },
      {
        organizationId: orgMalformedCurrencyId,
        opportunityNumber: 'UX2B2-MF-2',
        name: 'Bad 2-char currency',
        stage: 'CLOSED_WON',
        expectedValue: 2000,
        currency: 'US',
        createdById: ownerUserId,
      },
      {
        organizationId: orgMalformedCurrencyId,
        opportunityNumber: 'UX2B2-MF-3',
        name: 'Long word currency',
        stage: 'CLOSED_LOST',
        expectedValue: 500,
        currency: 'INVALID',
        createdById: ownerUserId,
      },
    ]);

    // 5. Other tenant org to verify tenant isolation
    orgOtherTenantId = await createOrg('UX2B2 Other Tenant CRM');
    await db.insert(leads).values({
      organizationId: orgOtherTenantId,
      leadNumber: 'UX2B2-OT-L1',
      title: 'Other Tenant Lead',
      firstName: 'Other',
      source: 'EMAIL',
      status: 'NEW',
      createdById: ownerUserId,
    });
    await db.insert(opportunities).values({
      organizationId: orgOtherTenantId,
      opportunityNumber: 'UX2B2-OT-O1',
      name: 'Other Tenant Opp',
      stage: 'CLOSED_WON',
      expectedValue: 999999,
      currency: 'EUR',
      createdById: ownerUserId,
    });

    // 6. Deterministic boundary org (tested with repository.getMetrics(..., { now: fixedNow }))
    // fixedNow = 2026-06-15T14:30:45.000Z
    // - month start:   2026-06-01T00:00:00.000Z
    // - 30d start:     2026-05-16T14:30:45.000Z
    // - quarter start: 2026-04-01T00:00:00.000Z
    orgBoundaryId = await createOrg('UX2B2 Boundary CRM');
    await db.insert(leads).values([
      {
        organizationId: orgBoundaryId,
        leadNumber: 'UX2B2-BD-L1',
        title: 'In month start exact',
        firstName: 'M1',
        source: 'WEBSITE',
        status: 'NEW',
        createdAt: new Date('2026-06-01T00:00:00.000Z'),
      },
      {
        organizationId: orgBoundaryId,
        leadNumber: 'UX2B2-BD-L2',
        title: 'Just before month start (inside 30d)',
        firstName: 'D1',
        source: 'REFERRAL',
        status: 'CONTACTED',
        createdAt: new Date('2026-05-31T23:59:59.999Z'),
      },
      {
        organizationId: orgBoundaryId,
        leadNumber: 'UX2B2-BD-L3',
        title: 'Exact 30d start',
        firstName: 'D2',
        source: 'EMAIL',
        status: 'QUALIFIED',
        createdAt: new Date('2026-05-16T14:30:45.000Z'),
      },
      {
        organizationId: orgBoundaryId,
        leadNumber: 'UX2B2-BD-L4',
        title: '1ms before 30d start (inside quarter)',
        firstName: 'Q1',
        source: 'COLD_CALL',
        status: 'NEW',
        createdAt: new Date('2026-05-16T14:30:44.999Z'),
      },
      {
        organizationId: orgBoundaryId,
        leadNumber: 'UX2B2-BD-L5',
        title: 'Exact quarter start',
        firstName: 'Q2',
        source: 'EXHIBITION',
        status: 'PROPOSAL',
        createdAt: new Date('2026-04-01T00:00:00.000Z'),
      },
      {
        organizationId: orgBoundaryId,
        leadNumber: 'UX2B2-BD-L6',
        title: 'Before quarter start (all only)',
        firstName: 'A1',
        source: 'OTHER',
        status: 'LOST',
        createdAt: new Date('2026-03-31T23:59:59.999Z'),
      },
      {
        organizationId: orgBoundaryId,
        leadNumber: 'UX2B2-BD-L7',
        title: 'After end boundary (excluded from bounded periods)',
        firstName: 'F1',
        source: 'WEBSITE',
        status: 'NEW',
        createdAt: new Date('2026-06-15T14:30:45.001Z'),
      },
    ]);
    await db.insert(opportunities).values([
      {
        organizationId: orgBoundaryId,
        opportunityNumber: 'UX2B2-BD-O1',
        name: 'Exact fixedNow end inclusive',
        stage: 'CLOSED_WON',
        expectedValue: 100,
        currency: 'USD',
        createdAt: new Date('2026-06-15T14:30:45.000Z'),
      },
      {
        organizationId: orgBoundaryId,
        opportunityNumber: 'UX2B2-BD-O2',
        name: 'Within quarter outside 30d',
        stage: 'PROPOSAL',
        expectedValue: 200,
        currency: 'USD',
        createdAt: new Date('2026-04-10T10:00:00.000Z'),
      },
      {
        organizationId: orgBoundaryId,
        opportunityNumber: 'UX2B2-BD-O3',
        name: 'Outside quarter',
        stage: 'NEGOTIATION',
        expectedValue: 400,
        currency: 'USD',
        createdAt: new Date('2026-02-01T00:00:00.000Z'),
      },
    ]);
    // Old pending followup from 2025 -> live snapshot MUST stay 2 across every period
    await db.insert(followups).values([
      {
        organizationId: orgBoundaryId,
        title: 'Old Pending Followup',
        scheduledAt: new Date('2025-01-10T10:00:00.000Z'),
        status: 'PENDING',
        createdAt: new Date('2025-01-01T00:00:00.000Z'),
      },
      {
        organizationId: orgBoundaryId,
        title: 'Recent Pending Followup',
        scheduledAt: new Date('2026-06-15T15:00:00.000Z'),
        status: 'PENDING',
        createdAt: new Date('2026-06-14T00:00:00.000Z'),
      },
      {
        organizationId: orgBoundaryId,
        title: 'Cancelled Followup',
        scheduledAt: new Date('2026-06-15T15:00:00.000Z'),
        status: 'CANCELLED',
        createdAt: new Date('2026-06-14T00:00:00.000Z'),
      },
    ]);

    // 7. HTTP live-clock period test org
    orgHttpPeriodId = await createOrg('UX2B2 HTTP Period CRM');
    const nowReal = new Date();
    const tenSecondsAgo = new Date(nowReal.getTime() - 10_000);
    const twoHundredDaysAgo = new Date(nowReal.getTime() - 200 * 86_400_000);
    await db.insert(opportunities).values([
      {
        organizationId: orgHttpPeriodId,
        opportunityNumber: 'UX2B2-HP-1',
        name: 'Current Opportunity',
        stage: 'CLOSED_WON',
        expectedValue: 5000,
        currency: 'USD',
        createdAt: tenSecondsAgo,
      },
      {
        organizationId: orgHttpPeriodId,
        opportunityNumber: 'UX2B2-HP-2',
        name: 'Old Opportunity',
        stage: 'PROPOSAL',
        expectedValue: 7000,
        currency: 'USD',
        createdAt: twoHundredDaysAgo,
      },
    ]);
    await db.insert(followups).values({
      organizationId: orgHttpPeriodId,
      title: 'Old HTTP Pending Followup',
      scheduledAt: twoHundredDaysAgo,
      status: 'PENDING',
      createdAt: twoHundredDaysAgo,
    });
  });

  after(async () => {
    if (createdOrgIds.length > 0) {
      await db.delete(followups).where(inArray(followups.organizationId, createdOrgIds));
      await db.delete(opportunities).where(inArray(opportunities.organizationId, createdOrgIds));
      await db.delete(leads).where(inArray(leads.organizationId, createdOrgIds));
      await db
        .delete(platformAuditLogs)
        .where(inArray(platformAuditLogs.organizationId, createdOrgIds));
      await db
        .delete(platformGlobalAuditLogs)
        .where(inArray(platformGlobalAuditLogs.targetOrganizationId, createdOrgIds));
      await db
        .delete(organizationEntitlements)
        .where(inArray(organizationEntitlements.organizationId, createdOrgIds));
      await db
        .delete(organizationSubscriptions)
        .where(inArray(organizationSubscriptions.organizationId, createdOrgIds));
      await db
        .delete(organizationMemberships)
        .where(inArray(organizationMemberships.organizationId, createdOrgIds));
      await db.delete(organizations).where(inArray(organizations.id, createdOrgIds));
    }
    if (createdUserIds.length > 0) {
      await db
        .delete(platformGlobalAuditLogs)
        .where(inArray(platformGlobalAuditLogs.actorUserId, createdUserIds));
      await db.delete(users).where(inArray(users.id, createdUserIds));
    }
    if (appServer) {
      await new Promise<void>((resolve) => appServer.close(() => resolve()));
    }
  });

  it('Computes exact UTC inclusive period bounds in resolveCrmPeriodBounds', () => {
    const fixedNow = new Date('2026-06-15T14:30:45.123Z');
    assert.equal(resolveCrmPeriodBounds('all', fixedNow), null);

    const monthBounds = resolveCrmPeriodBounds('month', fixedNow);
    assert.deepEqual(monthBounds, {
      start: new Date('2026-06-01T00:00:00.000Z'),
      end: fixedNow,
    });

    const rolling30 = resolveCrmPeriodBounds('30d', fixedNow);
    assert.deepEqual(rolling30, {
      start: new Date('2026-05-16T14:30:45.123Z'),
      end: fixedNow,
    });

    const quarterBounds = resolveCrmPeriodBounds('quarter', fixedNow);
    assert.deepEqual(quarterBounds, {
      start: new Date('2026-04-01T00:00:00.000Z'),
      end: fixedNow,
    });
  });

  it('Returns clean empty CRM dashboard state with 0 scalars and hasMixedCurrencies false', async () => {
    const { status, body } = await getDashboard(orgEmptyId, ownerToken);
    assert.equal(status, 200);
    assert.deepEqual(body.data, {
      period: 'all',
      totalLeads: 0,
      newLeads: 0,
      qualifiedLeads: 0,
      totalOpportunities: 0,
      openOpportunities: 0,
      totalPipelineValue: 0,
      wonOpportunitiesValue: 0,
      hasMixedCurrencies: false,
      pipelineValueByCurrency: [],
      pendingFollowupsCount: 0,
      stageDistribution: {},
      sourceDistribution: {},
    });
  });

  it('Handles single normalized currency accurately (including all-stage pipeline vs open vs won)', async () => {
    const { status, body } = await getDashboard(orgSingleCurrencyId, ownerToken);
    assert.equal(status, 200);
    assert.equal(body.data.period, 'all');
    assert.equal(body.data.totalLeads, 2);
    assert.equal(body.data.newLeads, 1);
    assert.equal(body.data.qualifiedLeads, 1);
    assert.equal(body.data.totalOpportunities, 3);
    assert.equal(body.data.openOpportunities, 1); // PROPOSAL only (CLOSED_WON & CLOSED_LOST excluded)
    assert.equal(body.data.totalPipelineValue, 60000); // all stages: 15k + 40k + 5k
    assert.equal(body.data.wonOpportunitiesValue, 40000); // CLOSED_WON only
    assert.equal(body.data.hasMixedCurrencies, false);
    assert.deepEqual(body.data.pipelineValueByCurrency, [
      { currency: 'INR', totalPipelineValue: 60000, wonOpportunitiesValue: 40000 },
    ]);
    assert.equal(body.data.pendingFollowupsCount, 1);
    assert.deepEqual(body.data.sourceDistribution, { WEBSITE: 1, REFERRAL: 1 });
    assert.deepEqual(body.data.stageDistribution, { PROPOSAL: 1, CLOSED_WON: 1, CLOSED_LOST: 1 });
  });

  it('Returns null scalars and alphabetically sorted currency breakdown for mixed-currency orgs', async () => {
    const { status, body } = await getDashboard(orgMixedCurrencyId, ownerToken);
    assert.equal(status, 200);
    assert.equal(body.data.hasMixedCurrencies, true);
    assert.equal(body.data.totalPipelineValue, null);
    assert.equal(body.data.wonOpportunitiesValue, null);
    assert.equal(body.data.totalOpportunities, 3);
    assert.equal(body.data.openOpportunities, 2);
    assert.deepEqual(body.data.pipelineValueByCurrency, [
      { currency: 'INR', totalPipelineValue: 250000, wonOpportunitiesValue: 0 },
      { currency: 'USD', totalPipelineValue: 20000, wonOpportunitiesValue: 8000 },
    ]);
  });

  it('Maps blank and malformed historical currencies to UNKNOWN (never defaults to USD)', async () => {
    const { status, body } = await getDashboard(orgMalformedCurrencyId, ownerToken);
    assert.equal(status, 200);
    assert.equal(body.data.hasMixedCurrencies, false);
    assert.equal(body.data.totalPipelineValue, 3500);
    assert.equal(body.data.wonOpportunitiesValue, 2000);
    assert.deepEqual(body.data.pipelineValueByCurrency, [
      { currency: 'UNKNOWN', totalPipelineValue: 3500, wonOpportunitiesValue: 2000 },
    ]);

    // Adding one USD opportunity switches it to mixed currencies (UNKNOWN + USD, scalars null)
    const oppRes = await fetch(`${baseUrl}/api/v1/crm/opportunities`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
        'x-organization-id': orgMalformedCurrencyId,
      },
      body: JSON.stringify({
        name: 'New Valid USD Opp',
        stage: 'QUALIFICATION',
        expectedValue: 500,
        currency: 'USD',
      }),
    });
    assert.equal(oppRes.status, 201);

    const afterAdd = await getDashboard(orgMalformedCurrencyId, ownerToken);
    assert.equal(afterAdd.status, 200);
    assert.equal(afterAdd.body.data.hasMixedCurrencies, true);
    assert.equal(afterAdd.body.data.totalPipelineValue, null);
    assert.equal(afterAdd.body.data.wonOpportunitiesValue, null);
    assert.deepEqual(afterAdd.body.data.pipelineValueByCurrency, [
      { currency: 'UNKNOWN', totalPipelineValue: 3500, wonOpportunitiesValue: 2000 },
      { currency: 'USD', totalPipelineValue: 500, wonOpportunitiesValue: 0 },
    ]);
  });

  it('Applies inclusive UTC period bounds cleanly while keeping pendingFollowupsCount as a live snapshot', async () => {
    const fixedNow = new Date('2026-06-15T14:30:45.000Z');

    const allRes = await repository.getMetrics(orgBoundaryId, { period: 'all', now: fixedNow });
    assert.equal(allRes.period, 'all');
    assert.equal(allRes.totalLeads, 7);
    assert.equal(allRes.totalOpportunities, 3);
    assert.equal(allRes.totalPipelineValue, 700);
    assert.equal(allRes.wonOpportunitiesValue, 100);
    assert.equal(allRes.pendingFollowupsCount, 2);

    const monthRes = await repository.getMetrics(orgBoundaryId, { period: 'month', now: fixedNow });
    assert.equal(monthRes.period, 'month');
    assert.equal(monthRes.totalLeads, 1); // L1 only (2026-06-01T00:00:00.000Z inclusive; L7 > fixedNow excluded)
    assert.equal(monthRes.totalOpportunities, 1); // O1 at exact fixedNow inclusive
    assert.equal(monthRes.totalPipelineValue, 100);
    assert.equal(monthRes.wonOpportunitiesValue, 100);
    assert.equal(monthRes.pendingFollowupsCount, 2); // Live snapshot unchanged!

    const rollingRes = await repository.getMetrics(orgBoundaryId, { period: '30d', now: fixedNow });
    assert.equal(rollingRes.period, '30d');
    assert.equal(rollingRes.totalLeads, 3); // L1, L2, L3 (exact 30d start inclusive; L4 1ms earlier excluded)
    assert.equal(rollingRes.totalOpportunities, 1);
    assert.equal(rollingRes.pendingFollowupsCount, 2);

    const quarterRes = await repository.getMetrics(orgBoundaryId, { period: 'quarter', now: fixedNow });
    assert.equal(quarterRes.period, 'quarter');
    assert.equal(quarterRes.totalLeads, 5); // L1..L5 (L6 before Apr 1 excluded, L7 after fixedNow excluded)
    assert.equal(quarterRes.totalOpportunities, 2); // O1 + O2
    assert.equal(quarterRes.totalPipelineValue, 300);
    assert.equal(quarterRes.wonOpportunitiesValue, 100);
    assert.equal(quarterRes.pendingFollowupsCount, 2);
  });

  it('Filters via HTTP ?period=month|30d|quarter|all, defaults omitted to all, and returns 422 on invalid period', async () => {
    const defaultRes = await getDashboard(orgHttpPeriodId, ownerToken);
    assert.equal(defaultRes.status, 200);
    assert.equal(defaultRes.body.data.period, 'all');
    assert.equal(defaultRes.body.data.totalOpportunities, 2);
    assert.equal(defaultRes.body.data.totalPipelineValue, 12000);
    assert.equal(defaultRes.body.data.pendingFollowupsCount, 1);

    for (const period of ['month', '30d', 'quarter'] as const) {
      const pRes = await getDashboard(orgHttpPeriodId, ownerToken, `?period=${period}`);
      assert.equal(pRes.status, 200);
      assert.equal(pRes.body.data.period, period);
      assert.equal(pRes.body.data.totalOpportunities, 1);
      assert.equal(pRes.body.data.totalPipelineValue, 5000);
      assert.equal(pRes.body.data.wonOpportunitiesValue, 5000);
      assert.equal(pRes.body.data.pendingFollowupsCount, 1); // Old followup preserved across all periods
    }

    const invalidRes = await getDashboard(orgHttpPeriodId, ownerToken, '?period=year');
    assert.equal(invalidRes.status, 422);
    assert.equal(invalidRes.body.success, false);
    assert.equal(invalidRes.body.error?.code, 'VALIDATION_ERROR');
  });

  it('Enforces tenant isolation, permissions, auth, and preserves aliases (/metrics, /pipeline, /activities)', async () => {
    // Tenant isolation check
    const emptyTenant = await getDashboard(orgEmptyId, ownerToken);
    assert.equal(emptyTenant.status, 200);
    assert.equal(emptyTenant.body.data.totalLeads, 0);
    assert.equal(emptyTenant.body.data.totalPipelineValue, 0);

    const otherTenant = await getDashboard(orgOtherTenantId, ownerToken);
    assert.equal(otherTenant.status, 200);
    assert.equal(otherTenant.body.data.totalLeads, 1);
    assert.equal(otherTenant.body.data.totalPipelineValue, 999999);

    // RBAC check
    const forbiddenRes = await getDashboard(orgEmptyId, restrictedToken);
    assert.equal(forbiddenRes.status, 403);

    // Unauthenticated & missing org header checks
    const unauthRes = await fetch(`${baseUrl}/api/v1/crm/dashboard`);
    assert.equal(unauthRes.status, 401);

    const missingOrgRes = await fetch(`${baseUrl}/api/v1/crm/dashboard`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    assert.equal(missingOrgRes.status, 400);

    // Alias parity & validation on aliases
    const rootRes = await getDashboard(orgSingleCurrencyId, ownerToken, '?period=all');
    assert.equal(rootRes.status, 200);
    for (const suffix of ['/metrics', '/pipeline', '/activities']) {
      const aliasRes = await getDashboard(orgSingleCurrencyId, ownerToken, '?period=all', suffix);
      assert.equal(aliasRes.status, 200);
      assert.deepEqual(aliasRes.body.data, rootRes.body.data);

      const badAliasRes = await getDashboard(orgSingleCurrencyId, ownerToken, '?period=bad', suffix);
      assert.equal(badAliasRes.status, 422);
    }
  });
});
