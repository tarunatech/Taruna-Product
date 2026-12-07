import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { Server } from 'node:http';
import { eq, inArray } from 'drizzle-orm';
import { createApp } from '../src/app';
import { db } from '../src/database/db';
import {
  users,
  organizations,
  organizationSubscriptions,
  organizationEntitlements,
  subscriptionPlans,
  platformAuditLogs,
  platformGlobalAuditLogs,
} from '../src/database/schema';
import { generateAccessToken } from '../src/common/auth/tokens';
import { StandardErrorCode } from '../src/platform/contracts/api/api.types';
import { PlatformOverviewService } from '../src/platform/admin/services/platformOverview.service';
import { globalAuditService } from '../src/platform/admin/services/globalAudit.service';

const FORBIDDEN_OVERVIEW_KEYS = new Set([
  'passwordHash',
  'password',
  'diagnosticReason',
  'backfillBatchId',
  'token',
  'accessToken',
  'refreshToken',
  'secret',
  'credentials',
]);

function assertNoSensitiveKeysDeep(obj: unknown, path = 'root'): void {
  if (!obj || typeof obj !== 'object') {
    return;
  }
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) => assertNoSensitiveKeysDeep(item, `${path}[${idx}]`));
    return;
  }
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    assert.equal(
      FORBIDDEN_OVERVIEW_KEYS.has(k),
      false,
      `Sensitive key "${k}" leaked at ${path}.${k}`
    );
    assertNoSensitiveKeysDeep(v, `${path}.${k}`);
  }
}

describe('UX-2A — Platform Owner Overview Metrics, Multi-Currency MRR & Audit Preview', () => {
  let appServer: Server;
  let baseUrl = '';

  const createdUserIds: string[] = [];
  const createdOrgIds: string[] = [];
  const createdPlanIds: string[] = [];
  const createdAuditLogIds: string[] = [];

  let platformOwnerId = '';
  let platformOwnerEmail = '';
  let platformOwnerToken = '';
  let normalUserToken = '';

  let baselineOverview: any;

  async function registerAndLogin(prefix: string) {
    const email = `ux2a_${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}@tarunaerp.com`;
    const password = 'Password123!';

    const reg = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, firstName: 'UX2A', lastName: prefix }),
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

    return { userId, email, token };
  }

  async function createTestOrg(name: string, status: 'ACTIVE' | 'SUSPENDED' = 'ACTIVE') {
    const slug = `ux2a-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    const [org] = await db
      .insert(organizations)
      .values({
        name,
        slug,
        currency: 'USD',
        timezone: 'UTC',
        status,
      })
      .returning();
    createdOrgIds.push(org.id);
    return org;
  }

  async function createTestPlan(input: {
    codePrefix: string;
    currency: string;
    priceMonthlyCents: number;
    priceYearlyCents: number;
    trialDays?: number;
    isActive: boolean;
    isPublic: boolean;
  }) {
    const code = `${input.codePrefix}_${Date.now().toString(36)}_${Math.random()
      .toString(36)
      .slice(2, 6)}`.toUpperCase();
    const [plan] = await db
      .insert(subscriptionPlans)
      .values({
        code,
        name: `Plan ${code}`,
        currency: input.currency,
        priceMonthlyCents: input.priceMonthlyCents,
        priceYearlyCents: input.priceYearlyCents,
        trialDays: input.trialDays ?? 14,
        defaultEntitlements: [{ productKey: 'ERP', moduleKey: 'sales' }],
        limits: {},
        isActive: input.isActive,
        isDefaultTrial: false,
        isPublic: input.isPublic,
      })
      .returning();
    createdPlanIds.push(plan.id);
    return plan;
  }

  before(async () => {
    const app = createApp();
    appServer = await new Promise<Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const addr = appServer.address();
    assert.ok(addr && typeof addr === 'object');
    baseUrl = `http://127.0.0.1:${addr.port}`;

    // Auth test users before snapshot baseline, OR create first PO to take baseline
    const po = await registerAndLogin('po');
    platformOwnerId = po.userId;
    platformOwnerEmail = po.email;
    await db
      .update(users)
      .set({ platformRole: 'PLATFORM_OWNER' })
      .where(eq(users.id, platformOwnerId));
    platformOwnerToken = generateAccessToken({
      id: platformOwnerId,
      email: platformOwnerEmail,
      platformRole: 'PLATFORM_OWNER',
    });

    const regularUser = await registerAndLogin('normal_user');
    normalUserToken = regularUser.token;

    // Take baseline overview BEFORE adding test orgs/plans/subs/extra users
    const baseRes = await fetch(`${baseUrl}/api/v1/platform/admin/overview`, {
      headers: { Authorization: `Bearer ${platformOwnerToken}` },
    });
    assert.equal(baseRes.status, 200);
    baselineOverview = ((await baseRes.json()) as any).data;

    // Add 1 extra PLATFORM_OWNER + 1 extra normal USER so user deltas can be checked accurately
    const extraPo = await registerAndLogin('po_extra');
    await db
      .update(users)
      .set({ platformRole: 'PLATFORM_OWNER' })
      .where(eq(users.id, extraPo.userId));
    await registerAndLogin('user_extra');

    // Create 3 plans: 1 USD active+public, 1 INR active+private, 1 USD inactive+private
    const usdPlan = await createTestPlan({
      codePrefix: 'UX2A_USD',
      currency: 'USD',
      priceMonthlyCents: 10000, // $100/mo
      priceYearlyCents: 120000, // $1200/yr -> $100/mo
      isActive: true,
      isPublic: true,
    });
    const inrPlan = await createTestPlan({
      codePrefix: 'UX2A_INR',
      currency: 'INR',
      priceMonthlyCents: 200000, // ₹2000/mo
      priceYearlyCents: 2400000, // ₹24000/yr -> ₹2000/mo
      isActive: true,
      isPublic: false,
    });
    const inactivePlan = await createTestPlan({
      codePrefix: 'UX2A_OFF',
      currency: 'USD',
      priceMonthlyCents: 50000,
      priceYearlyCents: 600000,
      isActive: false,
      isPublic: false,
    });

    const nowMs = Date.now();
    const day = 24 * 60 * 60 * 1000;
    const past10d = new Date(nowMs - 10 * day);
    const past2d = new Date(nowMs - 2 * day);
    const future3d = new Date(nowMs + 3 * day);
    const future12d = new Date(nowMs + 12 * day);
    const future30d = new Date(nowMs + 30 * day);
    const future300d = new Date(nowMs + 300 * day);

    // 1. ACTIVE USD MONTHLY ($100/mo = 10000 cents)
    const orgUsdMonthly = await createTestOrg('UX2A USD Monthly', 'ACTIVE');
    await db.insert(organizationSubscriptions).values({
      organizationId: orgUsdMonthly.id,
      planId: usdPlan.id,
      planCodeSnapshot: usdPlan.code,
      planNameSnapshot: usdPlan.name,
      billingCycle: 'MONTHLY',
      currencySnapshot: 'USD',
      priceCentsSnapshot: 10000,
      trialDaysSnapshot: 0,
      entitlementsSnapshot: usdPlan.defaultEntitlements,
      status: 'ACTIVE',
      isCurrent: true,
      currentPeriodStart: past10d,
      currentPeriodEnd: future30d,
    });

    // 2. ACTIVE USD YEARLY ($1200/yr -> 10000 cents/mo)
    const orgUsdYearly = await createTestOrg('UX2A USD Yearly', 'ACTIVE');
    await db.insert(organizationSubscriptions).values({
      organizationId: orgUsdYearly.id,
      planId: usdPlan.id,
      planCodeSnapshot: usdPlan.code,
      planNameSnapshot: usdPlan.name,
      billingCycle: 'YEARLY',
      currencySnapshot: 'USD',
      priceCentsSnapshot: 120000,
      trialDaysSnapshot: 0,
      entitlementsSnapshot: usdPlan.defaultEntitlements,
      status: 'ACTIVE',
      isCurrent: true,
      currentPeriodStart: past10d,
      currentPeriodEnd: future300d,
    });

    // 3. ACTIVE INR YEARLY (₹24000/yr -> 200000 paise/mo)
    const orgInrYearly = await createTestOrg('UX2A INR Yearly', 'ACTIVE');
    await db.insert(organizationSubscriptions).values({
      organizationId: orgInrYearly.id,
      planId: inrPlan.id,
      planCodeSnapshot: inrPlan.code,
      planNameSnapshot: inrPlan.name,
      billingCycle: 'YEARLY',
      currencySnapshot: 'INR',
      priceCentsSnapshot: 2400000,
      trialDaysSnapshot: 0,
      entitlementsSnapshot: inrPlan.defaultEntitlements,
      status: 'ACTIVE',
      isCurrent: true,
      currentPeriodStart: past10d,
      currentPeriodEnd: future300d,
    });

    // 4. CANCELLED USD MONTHLY (must be excluded from MRR)
    const orgCancelled = await createTestOrg('UX2A Cancelled', 'ACTIVE');
    await db.insert(organizationSubscriptions).values({
      organizationId: orgCancelled.id,
      planId: usdPlan.id,
      planCodeSnapshot: usdPlan.code,
      planNameSnapshot: usdPlan.name,
      billingCycle: 'MONTHLY',
      currencySnapshot: 'USD',
      priceCentsSnapshot: 50000,
      trialDaysSnapshot: 0,
      entitlementsSnapshot: usdPlan.defaultEntitlements,
      status: 'CANCELLED',
      isCurrent: true,
      currentPeriodStart: past10d,
      currentPeriodEnd: future30d,
      endedAt: past2d,
    });

    // 5. EXPIRED USD MONTHLY (must be excluded from MRR)
    const orgExpired = await createTestOrg('UX2A Expired', 'ACTIVE');
    await db.insert(organizationSubscriptions).values({
      organizationId: orgExpired.id,
      planId: usdPlan.id,
      planCodeSnapshot: usdPlan.code,
      planNameSnapshot: usdPlan.name,
      billingCycle: 'MONTHLY',
      currencySnapshot: 'USD',
      priceCentsSnapshot: 50000,
      trialDaysSnapshot: 0,
      entitlementsSnapshot: usdPlan.defaultEntitlements,
      status: 'EXPIRED',
      isCurrent: true,
      currentPeriodStart: past10d,
      currentPeriodEnd: past2d,
      endedAt: past2d,
    });

    // 6. Lazy EXPIRED (stored status ACTIVE, periodEnd in past -> effective EXPIRED, +0 MRR)
    const orgLazyExpired = await createTestOrg('UX2A Lazy Expired', 'ACTIVE');
    await db.insert(organizationSubscriptions).values({
      organizationId: orgLazyExpired.id,
      planId: usdPlan.id,
      planCodeSnapshot: usdPlan.code,
      planNameSnapshot: usdPlan.name,
      billingCycle: 'MONTHLY',
      currencySnapshot: 'USD',
      priceCentsSnapshot: 50000,
      trialDaysSnapshot: 0,
      entitlementsSnapshot: usdPlan.defaultEntitlements,
      status: 'ACTIVE',
      isCurrent: true,
      currentPeriodStart: past10d,
      currentPeriodEnd: past2d,
    });

    // 7. Lazy CANCELLED (stored status ACTIVE, cancelAtPeriodEnd=true & effectiveAt in past -> effective CANCELLED, +0 MRR)
    const orgLazyCancelled = await createTestOrg('UX2A Lazy Cancelled', 'ACTIVE');
    await db.insert(organizationSubscriptions).values({
      organizationId: orgLazyCancelled.id,
      planId: usdPlan.id,
      planCodeSnapshot: usdPlan.code,
      planNameSnapshot: usdPlan.name,
      billingCycle: 'MONTHLY',
      currencySnapshot: 'USD',
      priceCentsSnapshot: 50000,
      trialDaysSnapshot: 0,
      entitlementsSnapshot: usdPlan.defaultEntitlements,
      status: 'ACTIVE',
      isCurrent: true,
      cancelAtPeriodEnd: true,
      cancellationEffectiveAt: past2d,
      currentPeriodStart: past10d,
      currentPeriodEnd: future30d,
    });

    // 8. SUSPENDED subscription (+0 MRR)
    const orgSuspendedSub = await createTestOrg('UX2A Suspended Sub', 'ACTIVE');
    await db.insert(organizationSubscriptions).values({
      organizationId: orgSuspendedSub.id,
      planId: usdPlan.id,
      planCodeSnapshot: usdPlan.code,
      planNameSnapshot: usdPlan.name,
      billingCycle: 'MONTHLY',
      currencySnapshot: 'USD',
      priceCentsSnapshot: 50000,
      trialDaysSnapshot: 0,
      entitlementsSnapshot: usdPlan.defaultEntitlements,
      status: 'SUSPENDED',
      preSuspensionStatus: 'ACTIVE',
      suspendedAt: past2d,
      isCurrent: true,
      currentPeriodStart: past10d,
      currentPeriodEnd: future30d,
    });

    // 9. SUSPENDED organization with ACTIVE paid sub -> excluded from active orgs & excluded from MRR
    const orgSuspendedOrg = await createTestOrg('UX2A Suspended Org', 'SUSPENDED');
    await db.insert(organizationSubscriptions).values({
      organizationId: orgSuspendedOrg.id,
      planId: usdPlan.id,
      planCodeSnapshot: usdPlan.code,
      planNameSnapshot: usdPlan.name,
      billingCycle: 'MONTHLY',
      currencySnapshot: 'USD',
      priceCentsSnapshot: 99900,
      trialDaysSnapshot: 0,
      entitlementsSnapshot: usdPlan.defaultEntitlements,
      status: 'ACTIVE',
      isCurrent: true,
      currentPeriodStart: past10d,
      currentPeriodEnd: future30d,
    });

    // 10. TRIALING expiring within 7 days (trialEndsAt = +3 days)
    const orgTrialSoon = await createTestOrg('UX2A Trial Soon', 'ACTIVE');
    await db.insert(organizationSubscriptions).values({
      organizationId: orgTrialSoon.id,
      planId: inactivePlan.id,
      planCodeSnapshot: inactivePlan.code,
      planNameSnapshot: inactivePlan.name,
      billingCycle: 'TRIAL',
      currencySnapshot: 'USD',
      priceCentsSnapshot: 0,
      trialDaysSnapshot: 14,
      entitlementsSnapshot: inactivePlan.defaultEntitlements,
      status: 'TRIALING',
      isCurrent: true,
      trialStartsAt: past10d,
      trialEndsAt: future3d,
    });

    // 11. TRIALING NOT expiring soon (trialEndsAt = +12 days)
    const orgTrialLater = await createTestOrg('UX2A Trial Later', 'ACTIVE');
    await db.insert(organizationSubscriptions).values({
      organizationId: orgTrialLater.id,
      planId: inactivePlan.id,
      planCodeSnapshot: inactivePlan.code,
      planNameSnapshot: inactivePlan.name,
      billingCycle: 'TRIAL',
      currencySnapshot: 'USD',
      priceCentsSnapshot: 0,
      trialDaysSnapshot: 14,
      entitlementsSnapshot: inactivePlan.defaultEntitlements,
      status: 'TRIALING',
      isCurrent: true,
      trialStartsAt: past2d,
      trialEndsAt: future12d,
    });

    // 12. TRIALING lazy expired (trialEndsAt in past -> effective EXPIRED, not expiring soon)
    const orgTrialExpired = await createTestOrg('UX2A Trial Expired', 'ACTIVE');
    await db.insert(organizationSubscriptions).values({
      organizationId: orgTrialExpired.id,
      planId: inactivePlan.id,
      planCodeSnapshot: inactivePlan.code,
      planNameSnapshot: inactivePlan.name,
      billingCycle: 'TRIAL',
      currencySnapshot: 'USD',
      priceCentsSnapshot: 0,
      trialDaysSnapshot: 14,
      entitlementsSnapshot: inactivePlan.defaultEntitlements,
      status: 'TRIALING',
      isCurrent: true,
      trialStartsAt: past10d,
      trialEndsAt: past2d,
    });

    // 13. Organization WITHOUT a current subscription
    await createTestOrg('UX2A No Sub', 'ACTIVE');

    // Audit preview test record with nested camelCase & snake_case secrets to confirm sanitization
    const recordedAudit = await globalAuditService.record(db, {
      actor: {
        userId: platformOwnerId,
        email: platformOwnerEmail,
        platformRole: 'PLATFORM_OWNER',
      },
      action: 'PLAN_CREATED',
      targetType: 'PLAN',
      targetId: usdPlan.id,
      reason: 'UX-2A overview audit preview test event',
      newValues: {
        code: usdPlan.code,
        secret: 'do-not-expose',
        passwordHash: 'hashed',
        password_hash: 'snake-hashed',
        api_key: 'snake-api-key',
        access_token: 'snake-access-token',
        nested: {
          api_key: 'nested-key',
          refresh_token: 'nested-refresh',
          safeField: 'keep-me',
        },
        items: [
          { access_token: 'array-token', label: 'visible-label' },
        ],
      },
    });
    createdAuditLogIds.push(recordedAudit.id);
  });

  after(async () => {
    if (createdAuditLogIds.length > 0) {
      await db
        .delete(platformGlobalAuditLogs)
        .where(inArray(platformGlobalAuditLogs.id, createdAuditLogIds));
    }
    if (createdOrgIds.length > 0) {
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
      await db.delete(organizations).where(inArray(organizations.id, createdOrgIds));
    }
    if (createdPlanIds.length > 0) {
      await db.delete(subscriptionPlans).where(inArray(subscriptionPlans.id, createdPlanIds));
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

  it('Enforces Platform Owner authorization, rejects USER accounts, and works without x-organization-id', async () => {
    const unauth = await fetch(`${baseUrl}/api/v1/platform/admin/overview`);
    assert.equal(unauth.status, 401);

    const forbiddenUser = await fetch(`${baseUrl}/api/v1/platform/admin/overview`, {
      headers: { Authorization: `Bearer ${normalUserToken}` },
    });
    assert.equal(forbiddenUser.status, 403);
    const forbiddenBody = (await forbiddenUser.json()) as any;
    assert.equal(forbiddenBody.error?.code, StandardErrorCode.FORBIDDEN);

    const forbiddenWithOrgHeader = await fetch(`${baseUrl}/api/v1/platform/admin/overview`, {
      headers: {
        Authorization: `Bearer ${normalUserToken}`,
        'x-organization-id': createdOrgIds[0],
      },
    });
    assert.equal(forbiddenWithOrgHeader.status, 403);

    // Works cleanly with NO x-organization-id header
    const allowed = await fetch(`${baseUrl}/api/v1/platform/admin/overview`, {
      headers: { Authorization: `Bearer ${platformOwnerToken}` },
    });
    assert.equal(allowed.status, 200);
    const body = (await allowed.json()) as any;
    assert.equal(body.success, true);
    assertNoSensitiveKeysDeep(body.data);
  });

  it('Computes accurate organization, user, plan, subscription status, missing-sub, trial expiry, and multi-currency Estimated Contract MRR metrics', async () => {
    const res = await fetch(`${baseUrl}/api/v1/platform/admin/overview`, {
      headers: { Authorization: `Bearer ${platformOwnerToken}` },
    });
    assert.equal(res.status, 200);
    const overview = ((await res.json()) as any).data;

    // Organizations: +13 total, +12 active, +1 suspended
    assert.equal(overview.totalOrganizations - baselineOverview.totalOrganizations, 13);
    assert.equal(overview.activeOrganizations - baselineOverview.activeOrganizations, 12);
    assert.equal(overview.suspendedOrganizations - baselineOverview.suspendedOrganizations, 1);

    // Users: +2 total (+1 PLATFORM_OWNER, +1 USER)
    assert.equal(overview.totalUsers - baselineOverview.totalUsers, 2);
    assert.equal(overview.platformOwnersCount - baselineOverview.platformOwnersCount, 1);
    assert.equal(overview.normalUsersCount - baselineOverview.normalUsersCount, 1);

    // Plans: +3 total, +2 active, +1 public
    assert.equal(overview.plans.total - baselineOverview.plans.total, 3);
    assert.equal(overview.plans.active - baselineOverview.plans.active, 2);
    assert.equal(overview.plans.public - baselineOverview.plans.public, 1);

    // Subscriptions by effective status:
    // ACTIVE: Org1 + Org2 + Org3 + Org9 = +4
    // TRIALING: Org10 + Org11 = +2
    // EXPIRED: Org5 + Org6 (lazy expired) + Org12 (lazy trial expired) = +3
    // CANCELLED: Org4 + Org7 (lazy cancelled) = +2
    // SUSPENDED: Org8 = +1
    assert.equal(
      overview.subscriptions.byStatus.ACTIVE - baselineOverview.subscriptions.byStatus.ACTIVE,
      4
    );
    assert.equal(
      overview.subscriptions.byStatus.TRIALING - baselineOverview.subscriptions.byStatus.TRIALING,
      2
    );
    assert.equal(
      overview.subscriptions.byStatus.EXPIRED - baselineOverview.subscriptions.byStatus.EXPIRED,
      3
    );
    assert.equal(
      overview.subscriptions.byStatus.CANCELLED - baselineOverview.subscriptions.byStatus.CANCELLED,
      2
    );
    assert.equal(
      overview.subscriptions.byStatus.SUSPENDED - baselineOverview.subscriptions.byStatus.SUSPENDED,
      1
    );

    // Organizations without current sub: +1 (Org13)
    assert.equal(
      overview.subscriptions.organizationsWithoutCurrent -
        baselineOverview.subscriptions.organizationsWithoutCurrent,
      1
    );

    // Trials expiring within 7 days: +1 (Org10 only; Org11 is +12d, Org12 is expired)
    assert.equal(overview.subscriptions.trialsExpiringWindowDays, 7);
    assert.equal(
      overview.subscriptions.trialsExpiringSoonCount -
        baselineOverview.subscriptions.trialsExpiringSoonCount,
      1
    );

    // Multi-currency Estimated Contract MRR:
    // USD delta = 10000 (Monthly) + 10000 (120000/12 Yearly) = +20000 cents, +2 active paid subs
    // (Excludes Org4 cancelled, Org5 expired, Org6 lazy expired, Org7 lazy cancelled, Org8 suspended sub, Org9 suspended org, trials)
    // INR delta = 200000 (2400000/12 Yearly) paise, +1 active paid sub
    const findMrr = (arr: any[], currency: string) =>
      arr.find((x) => x.currency === currency) || {
        currency,
        estimatedMonthlyCents: 0,
        activePaidSubscriptionsCount: 0,
      };

    const baseUsd = findMrr(baselineOverview.estimatedContractMrrByCurrency, 'USD');
    const curUsd = findMrr(overview.estimatedContractMrrByCurrency, 'USD');
    assert.equal(curUsd.estimatedMonthlyCents - baseUsd.estimatedMonthlyCents, 20000);
    assert.equal(curUsd.activePaidSubscriptionsCount - baseUsd.activePaidSubscriptionsCount, 2);

    const baseInr = findMrr(baselineOverview.estimatedContractMrrByCurrency, 'INR');
    const curInr = findMrr(overview.estimatedContractMrrByCurrency, 'INR');
    assert.equal(curInr.estimatedMonthlyCents - baseInr.estimatedMonthlyCents, 200000);
    assert.equal(curInr.activePaidSubscriptionsCount - baseInr.activePaidSubscriptionsCount, 1);

    // Ensure generatedAt timestamp is valid ISO
    assert.equal(Number.isNaN(Date.parse(overview.generatedAt)), false);
  });

  it('Paginates full audit explorer cleanly (including snake_case & nested sanitization) while /audit-logs/preview exposes only minimal preview fields', async () => {
    const unauthPreview = await fetch(`${baseUrl}/api/v1/platform/admin/audit-logs/preview?limit=6`);
    assert.equal(unauthPreview.status, 401);

    const forbiddenPreview = await fetch(
      `${baseUrl}/api/v1/platform/admin/audit-logs/preview?limit=6`,
      { headers: { Authorization: `Bearer ${normalUserToken}` } }
    );
    assert.equal(forbiddenPreview.status, 403);

    // 1. Minimal preview endpoint: only the 8 rendered preview fields, zero metadata/diff payloads
    const previewRes = await fetch(
      `${baseUrl}/api/v1/platform/admin/audit-logs/preview?limit=6`,
      { headers: { Authorization: `Bearer ${platformOwnerToken}` } }
    );
    assert.equal(previewRes.status, 200);
    const previewBody = (await previewRes.json()) as any;
    assert.ok(Array.isArray(previewBody.data));
    assert.ok(previewBody.data.length <= 6);

    const previewItem = previewBody.data.find((x: any) => x.id === createdAuditLogIds[0]);
    assert.ok(previewItem, 'Expected seeded global audit log entry in /audit-logs/preview');
    assert.equal(previewItem.reason, 'UX-2A overview audit preview test event');
    assert.deepEqual(Object.keys(previewItem).sort(), [
      'action',
      'actorEmailSnapshot',
      'actorUserId',
      'createdAt',
      'id',
      'reason',
      'targetOrganizationId',
      'targetType',
    ]);
    for (const omittedKey of [
      'ipAddress',
      'userAgent',
      'correlationId',
      'oldValues',
      'newValues',
      'targetId',
      'actorPlatformRole',
    ]) {
      assert.equal(omittedKey in previewItem, false, `Unexpected metadata key "${omittedKey}" in preview DTO`);
    }

    // 2. Existing full Audit Logs explorer remains intact AND strips camelCase, snake_case, nested & array secrets
    const fullRes = await fetch(`${baseUrl}/api/v1/platform/admin/audit-logs?page=1&limit=6`, {
      headers: { Authorization: `Bearer ${platformOwnerToken}` },
    });
    assert.equal(fullRes.status, 200);
    const fullBody = (await fullRes.json()) as any;
    assert.ok(Array.isArray(fullBody.data));
    assert.equal(fullBody.meta.limit, 6);

    const fullItem = fullBody.data.find((x: any) => x.id === createdAuditLogIds[0]);
    assert.ok(fullItem, 'Expected seeded global audit log entry in full audit explorer');
    assert.equal(fullItem.newValues.code !== undefined, true);
    assert.equal(fullItem.newValues.nested?.safeField, 'keep-me');
    assert.equal(fullItem.newValues.items?.[0]?.label, 'visible-label');

    // Explicitly assert snake_case and nested keys are stripped
    for (const forbiddenSnakeKey of ['password_hash', 'api_key', 'access_token']) {
      assert.equal(forbiddenSnakeKey in fullItem.newValues, false);
    }
    assert.equal('api_key' in fullItem.newValues.nested, false);
    assert.equal('refresh_token' in fullItem.newValues.nested, false);
    assert.equal('access_token' in fullItem.newValues.items[0], false);
    assertNoSensitiveKeysDeep(fullBody.data);
  });

  it('Enforces exact trial boundaries, suspended-org trial-expiry exclusion, fractional yearly MRR rounding, and LEGACY/zero/trial MRR exclusions', async () => {
    const svc = new PlatformOverviewService(db);
    const fixedNow = new Date('2026-12-03T12:00:00.000Z');
    const msPerDay = 24 * 60 * 60 * 1000;
    const exactNow = new Date(fixedNow.getTime());
    const exact7Days = new Date(fixedNow.getTime() + 7 * msPerDay);
    const over7Days = new Date(fixedNow.getTime() + 7 * msPerDay + 1000);
    const past1Day = new Date(fixedNow.getTime() - msPerDay);
    const future3Days = new Date(fixedNow.getTime() + 3 * msPerDay);
    const future30Days = new Date(fixedNow.getTime() + 30 * msPerDay);
    const future365Days = new Date(fixedNow.getTime() + 365 * msPerDay);

    const before = await svc.getOverview({ now: fixedNow });

    const eurPlan = await createTestPlan({
      codePrefix: 'UX2A_EUR',
      currency: 'EUR',
      priceMonthlyCents: 1000,
      priceYearlyCents: 10000, // 10000 / 12 = 833.333...
      isActive: true,
      isPublic: true,
    });
    const legacyPlan = await createTestPlan({
      codePrefix: 'UX2A_LEG',
      currency: 'GBP',
      priceMonthlyCents: 0,
      priceYearlyCents: 0,
      isActive: true,
      isPublic: false,
    });

    // A. trialEndsAt === now -> EXPIRED, NOT TRIALING, NOT expiring soon
    const orgTrialEqualNow = await createTestOrg('UX2A Trial == Now', 'ACTIVE');
    await db.insert(organizationSubscriptions).values({
      organizationId: orgTrialEqualNow.id,
      planId: eurPlan.id,
      planCodeSnapshot: eurPlan.code,
      planNameSnapshot: eurPlan.name,
      billingCycle: 'TRIAL',
      currencySnapshot: 'EUR',
      priceCentsSnapshot: 0,
      trialDaysSnapshot: 14,
      entitlementsSnapshot: eurPlan.defaultEntitlements,
      status: 'TRIALING',
      isCurrent: true,
      trialStartsAt: past1Day,
      trialEndsAt: exactNow,
    });

    // B. trialEndsAt === now + 7 days -> TRIALING AND counted in trialsExpiringSoonCount
    const orgTrialExact7d = await createTestOrg('UX2A Trial == 7d', 'ACTIVE');
    await db.insert(organizationSubscriptions).values({
      organizationId: orgTrialExact7d.id,
      planId: eurPlan.id,
      planCodeSnapshot: eurPlan.code,
      planNameSnapshot: eurPlan.name,
      billingCycle: 'TRIAL',
      currencySnapshot: 'EUR',
      priceCentsSnapshot: 0,
      trialDaysSnapshot: 14,
      entitlementsSnapshot: eurPlan.defaultEntitlements,
      status: 'TRIALING',
      isCurrent: true,
      trialStartsAt: past1Day,
      trialEndsAt: exact7Days,
    });

    // C. trialEndsAt > now + 7 days -> TRIALING, NOT counted in trialsExpiringSoonCount
    const orgTrialOver7d = await createTestOrg('UX2A Trial > 7d', 'ACTIVE');
    await db.insert(organizationSubscriptions).values({
      organizationId: orgTrialOver7d.id,
      planId: eurPlan.id,
      planCodeSnapshot: eurPlan.code,
      planNameSnapshot: eurPlan.name,
      billingCycle: 'TRIAL',
      currencySnapshot: 'EUR',
      priceCentsSnapshot: 0,
      trialDaysSnapshot: 14,
      entitlementsSnapshot: eurPlan.defaultEntitlements,
      status: 'TRIALING',
      isCurrent: true,
      trialStartsAt: past1Day,
      trialEndsAt: over7Days,
    });

    // D. TRIALING with scheduled cancellation already effective -> CANCELLED, NOT TRIALING, NOT expiring soon
    const orgTrialScheduledCancelled = await createTestOrg('UX2A Trial Sched Cancel', 'ACTIVE');
    await db.insert(organizationSubscriptions).values({
      organizationId: orgTrialScheduledCancelled.id,
      planId: eurPlan.id,
      planCodeSnapshot: eurPlan.code,
      planNameSnapshot: eurPlan.name,
      billingCycle: 'TRIAL',
      currencySnapshot: 'EUR',
      priceCentsSnapshot: 0,
      trialDaysSnapshot: 14,
      entitlementsSnapshot: eurPlan.defaultEntitlements,
      status: 'TRIALING',
      isCurrent: true,
      cancelAtPeriodEnd: true,
      cancellationEffectiveAt: past1Day,
      trialStartsAt: past1Day,
      trialEndsAt: future3Days,
    });

    // E. SUSPENDED org with TRIALING expiring in 3 days -> still counts in byStatus.TRIALING, excluded from trialsExpiringSoonCount!
    const orgSuspendedTrial = await createTestOrg('UX2A Suspended Org Trial', 'SUSPENDED');
    await db.insert(organizationSubscriptions).values({
      organizationId: orgSuspendedTrial.id,
      planId: eurPlan.id,
      planCodeSnapshot: eurPlan.code,
      planNameSnapshot: eurPlan.name,
      billingCycle: 'TRIAL',
      currencySnapshot: 'EUR',
      priceCentsSnapshot: 0,
      trialDaysSnapshot: 14,
      entitlementsSnapshot: eurPlan.defaultEntitlements,
      status: 'TRIALING',
      isCurrent: true,
      trialStartsAt: past1Day,
      trialEndsAt: future3Days,
    });

    // F. Two ACTIVE EUR YEARLY contracts of 10000 cents/yr each -> SUM(10000/12 + 10000/12) = 1666.666 -> ROUND = 1667 cents!
    for (const label of ['UX2A EUR Yearly 1', 'UX2A EUR Yearly 2']) {
      const orgEur = await createTestOrg(label, 'ACTIVE');
      await db.insert(organizationSubscriptions).values({
        organizationId: orgEur.id,
        planId: eurPlan.id,
        planCodeSnapshot: eurPlan.code,
        planNameSnapshot: eurPlan.name,
        billingCycle: 'YEARLY',
        currencySnapshot: 'EUR',
        priceCentsSnapshot: 10000,
        trialDaysSnapshot: 0,
        entitlementsSnapshot: eurPlan.defaultEntitlements,
        status: 'ACTIVE',
        isCurrent: true,
        currentPeriodStart: past1Day,
        currentPeriodEnd: future365Days,
      });
    }

    // G. LEGACY ACTIVE (even with non-zero snapshot) -> counts in byStatus.ACTIVE, excluded from MRR
    const orgLegacy = await createTestOrg('UX2A Legacy Active', 'ACTIVE');
    await db.insert(organizationSubscriptions).values({
      organizationId: orgLegacy.id,
      planId: legacyPlan.id,
      planCodeSnapshot: legacyPlan.code,
      planNameSnapshot: legacyPlan.name,
      billingCycle: 'LEGACY',
      currencySnapshot: 'GBP',
      priceCentsSnapshot: 5000,
      trialDaysSnapshot: 0,
      entitlementsSnapshot: legacyPlan.defaultEntitlements,
      status: 'ACTIVE',
      isCurrent: true,
      currentPeriodStart: null,
      currentPeriodEnd: null,
    });

    // H. Zero-price MONTHLY ACTIVE & non-zero TRIAL -> excluded from GBP MRR
    const orgZeroMonthly = await createTestOrg('UX2A Zero Monthly', 'ACTIVE');
    await db.insert(organizationSubscriptions).values({
      organizationId: orgZeroMonthly.id,
      planId: legacyPlan.id,
      planCodeSnapshot: legacyPlan.code,
      planNameSnapshot: legacyPlan.name,
      billingCycle: 'MONTHLY',
      currencySnapshot: 'GBP',
      priceCentsSnapshot: 0,
      trialDaysSnapshot: 0,
      entitlementsSnapshot: legacyPlan.defaultEntitlements,
      status: 'ACTIVE',
      isCurrent: true,
      currentPeriodStart: past1Day,
      currentPeriodEnd: future30Days,
    });

    const orgNonZeroTrial = await createTestOrg('UX2A NonZero Trial', 'ACTIVE');
    await db.insert(organizationSubscriptions).values({
      organizationId: orgNonZeroTrial.id,
      planId: legacyPlan.id,
      planCodeSnapshot: legacyPlan.code,
      planNameSnapshot: legacyPlan.name,
      billingCycle: 'TRIAL',
      currencySnapshot: 'GBP',
      priceCentsSnapshot: 9900,
      trialDaysSnapshot: 14,
      entitlementsSnapshot: legacyPlan.defaultEntitlements,
      status: 'TRIALING',
      isCurrent: true,
      trialStartsAt: past1Day,
      trialEndsAt: over7Days,
    });

    const afterOverview = await svc.getOverview({ now: fixedNow });

    // Status breakdown checks (byStatus includes Org E suspended org's TRIALING row + C + B + H2):
    // TRIALING delta: B + C + E + H2 = +4
    assert.equal(
      afterOverview.subscriptions.byStatus.TRIALING - before.subscriptions.byStatus.TRIALING,
      4
    );
    // EXPIRED delta: A (trialEndsAt === now) = +1
    assert.equal(
      afterOverview.subscriptions.byStatus.EXPIRED - before.subscriptions.byStatus.EXPIRED,
      1
    );
    // CANCELLED delta: D (trial scheduled cancel effective) = +1
    assert.equal(
      afterOverview.subscriptions.byStatus.CANCELLED - before.subscriptions.byStatus.CANCELLED,
      1
    );
    // ACTIVE delta: F1 + F2 + G (LEGACY) + H1 ($0 monthly) = +4
    assert.equal(
      afterOverview.subscriptions.byStatus.ACTIVE - before.subscriptions.byStatus.ACTIVE,
      4
    );

    // trialsExpiringSoonCount delta: ONLY B (+1) — excludes A (=== now), C (> 7d), D (cancelled), E (org SUSPENDED), H2 (> 7d)
    assert.equal(
      afterOverview.subscriptions.trialsExpiringSoonCount -
        before.subscriptions.trialsExpiringSoonCount,
      1
    );

    // EUR MRR delta: 2 * 10000 / 12.0 = 1666.666 -> 1667 cents (NOT 833 * 2 = 1666)
    const getCurr = (arr: any[], c: string) =>
      arr.find((x) => x.currency === c) || {
        currency: c,
        estimatedMonthlyCents: 0,
        activePaidSubscriptionsCount: 0,
      };
    const eurBefore = getCurr(before.estimatedContractMrrByCurrency, 'EUR');
    const eurAfter = getCurr(afterOverview.estimatedContractMrrByCurrency, 'EUR');
    assert.equal(eurAfter.estimatedMonthlyCents - eurBefore.estimatedMonthlyCents, 1667);
    assert.equal(
      eurAfter.activePaidSubscriptionsCount - eurBefore.activePaidSubscriptionsCount,
      2
    );

    // GBP MRR delta: MUST BE 0 (excludes G LEGACY, H1 $0 monthly, H2 non-zero TRIAL)
    const gbpBefore = getCurr(before.estimatedContractMrrByCurrency, 'GBP');
    const gbpAfter = getCurr(afterOverview.estimatedContractMrrByCurrency, 'GBP');
    assert.equal(gbpAfter.estimatedMonthlyCents - gbpBefore.estimatedMonthlyCents, 0);
    assert.equal(
      gbpAfter.activePaidSubscriptionsCount - gbpBefore.activePaidSubscriptionsCount,
      0
    );
  });

  it('Handles empty database state gracefully in PlatformOverviewService without divide-by-zero or null crashes', async () => {
    // Minimal unit mock simulating 0 rows across all aggregate queries
    let selectCallIdx = 0;
    const emptyResultSets = [
      [{ totalOrganizations: 0, activeOrganizations: 0, suspendedOrganizations: 0 }],
      [{ totalUsers: 0, platformOwnersCount: 0, normalUsersCount: 0 }],
      [{ total: 0, active: 0, publicCount: 0 }],
      [{ organizationsWithoutCurrent: 0 }],
      [{ trialing: 0, active: 0, expired: 0, cancelled: 0, suspended: 0, trialsExpiringSoonCount: 0 }],
      [], // mrrRows
    ];

    const makeFakeChain = (rows: any[]) => {
      const chain: any = {
        from: () => chain,
        leftJoin: () => chain,
        innerJoin: () => chain,
        where: () => chain,
        groupBy: () => chain,
        orderBy: () => Promise.resolve(rows),
        then: (resolve: (val: any) => void, reject: (err: unknown) => void) =>
          Promise.resolve(rows).then(resolve, reject),
      };
      return chain;
    };

    const fakeDb = {
      select: () => makeFakeChain(emptyResultSets[selectCallIdx++] || []),
    } as any;

    const svc = new PlatformOverviewService(fakeDb);
    const emptyOverview = await svc.getOverview({ now: new Date('2026-12-03T06:00:00.000Z') });

    assert.equal(emptyOverview.totalOrganizations, 0);
    assert.equal(emptyOverview.normalUsersCount, 0);
    assert.equal(emptyOverview.plans.total, 0);
    assert.equal(emptyOverview.subscriptions.organizationsWithoutCurrent, 0);
    assert.equal(emptyOverview.subscriptions.trialsExpiringSoonCount, 0);
    assert.deepEqual(emptyOverview.subscriptions.byStatus, {
      TRIALING: 0,
      ACTIVE: 0,
      EXPIRED: 0,
      CANCELLED: 0,
      SUSPENDED: 0,
    });
    assert.deepEqual(emptyOverview.estimatedContractMrrByCurrency, []);
    assert.equal(emptyOverview.generatedAt, '2026-12-03T06:00:00.000Z');
  });
});
