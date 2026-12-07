import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { Server } from 'node:http';
import { eq, and, inArray, desc } from 'drizzle-orm';
import { createApp } from '../src/app';
import { db } from '../src/database/db';
import {
  users,
  organizations,
  organizationMemberships,
  organizationMembershipRoles,
  roles,
  subscriptionPlans,
  organizationSubscriptions,
  organizationEntitlements,
  platformAuditLogs,
  platformGlobalAuditLogs,
  SUPPORTED_ENTITLEMENT_CATALOG,
} from '../src/database/schema';
import { generateAccessToken } from '../src/common/auth/tokens';
import {
  evaluateEffectiveSubscriptionStatus,
  verifyPersistedOrganizationSubscriptionState,
} from '../src/platform/subscriptions/subscriptionEvaluator.service';
import { GlobalAuditService } from '../src/platform/admin/services/globalAudit.service';
import { platformPlanAdminService } from '../src/platform/admin/services/platformPlanAdmin.service';
import { platformSubscriptionAdminService } from '../src/platform/admin/services/platformSubscriptionAdmin.service';

describe('Phase 1C.4b.3 — Organization Subscription Lifecycle Management', () => {
  let appServer: Server;
  let baseUrl = '';

  const createdUserIds: string[] = [];
  const createdOrgIds: string[] = [];
  const createdPlanIds: string[] = [];

  let platformOwnerId = '';
  let platformOwnerEmail = '';
  let platformOwnerToken = '';
  let inactivePlatformOwnerId = '';
  let inactivePlatformOwnerToken = '';
  let demotedPlatformOwnerId = '';
  let demotedPlatformOwnerToken = '';

  let tenantOwnerId = '';
  let tenantOwnerToken = '';
  let tenantAdminId = '';
  let tenantAdminToken = '';
  let tenantMemberId = '';
  let tenantMemberToken = '';

  let freeTrialPlanId = '';
  let legacyPlanId = '';
  let starterPlanId = '';
  let starterPlanCode = '';
  let starterDefaultEntitlements: Array<{ productKey: string; moduleKey: string }> = [];
  let proPlanId = '';
  let proPlanCode = '';
  let proDefaultEntitlements: Array<{ productKey: string; moduleKey: string }> = [];
  let inactivePlanId = '';
  let inactivePlanCode = '';

  let orgBaseId = '';
  let unrelatedSuspendedOrgId = '';

  async function registerAndLogin(prefix: string) {
    const email = `p1c4b3_${prefix}_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 6)}@tarunaerp.com`;
    const password = 'Password123!';
    const reg = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, firstName: 'P1C4B3', lastName: prefix }),
    });
    assert.equal(reg.status, 201);
    const userId = ((await reg.json()) as any).data.id as string;
    createdUserIds.push(userId);

    const login = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    assert.equal(login.status, 200);
    const token = ((await login.json()) as any).data.accessToken as string;
    return { userId, email, token };
  }

  async function createOrgViaApi(token: string, name: string): Promise<string> {
    const cleanPart = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 18)
      .replace(/-+$/g, '');
    const slug = `p1c4b3-${cleanPart}-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 6)}`;
    const res = await fetch(`${baseUrl}/api/v1/organizations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ name, slug }),
    });
    assert.equal(res.status, 201);
    const orgId = ((await res.json()) as any).data.id as string;
    createdOrgIds.push(orgId);
    return orgId;
  }

  async function createBareOrg(name: string): Promise<string> {
    const slug = `p1c4b3-bare-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 7)}`;
    const [org] = await db
      .insert(organizations)
      .values({
        name,
        slug,
        status: 'ACTIVE',
      })
      .returning();
    createdOrgIds.push(org.id);
    return org.id;
  }

  async function addMemberRole(orgId: string, userId: string, roleSlug: string) {
    const [roleRow] = await db
      .select()
      .from(roles)
      .where(and(eq(roles.organizationId, orgId), eq(roles.slug, roleSlug)))
      .limit(1);
    assert.ok(roleRow);
    const [membership] = await db
      .insert(organizationMemberships)
      .values({ organizationId: orgId, userId, status: 'ACTIVE' })
      .returning();
    await db.insert(organizationMembershipRoles).values({
      membershipId: membership.id,
      roleId: roleRow.id,
    });
  }

  function makeAuthHeaders(token: string, orgContextId?: string) {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    };
    if (orgContextId) {
      headers['X-Organization-ID'] = orgContextId;
    }
    return headers;
  }

  before(async () => {
    const app = createApp();
    appServer = await new Promise<Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const addr = appServer.address();
    assert.ok(addr && typeof addr === 'object');
    baseUrl = `http://127.0.0.1:${addr.port}`;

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

    const inactivePo = await registerAndLogin('po_inactive');
    inactivePlatformOwnerId = inactivePo.userId;
    await db
      .update(users)
      .set({ platformRole: 'PLATFORM_OWNER', status: 'SUSPENDED' })
      .where(eq(users.id, inactivePlatformOwnerId));
    inactivePlatformOwnerToken = generateAccessToken({
      id: inactivePlatformOwnerId,
      email: inactivePo.email,
      platformRole: 'PLATFORM_OWNER',
    });

    const demotedPo = await registerAndLogin('po_demoted');
    demotedPlatformOwnerId = demotedPo.userId;
    demotedPlatformOwnerToken = generateAccessToken({
      id: demotedPlatformOwnerId,
      email: demotedPo.email,
      platformRole: 'PLATFORM_OWNER',
    });

    const tOwner = await registerAndLogin('owner');
    tenantOwnerId = tOwner.userId;
    tenantOwnerToken = tOwner.token;

    const tAdmin = await registerAndLogin('admin');
    tenantAdminId = tAdmin.userId;
    tenantAdminToken = tAdmin.token;

    const tMember = await registerAndLogin('member');
    tenantMemberId = tMember.userId;
    tenantMemberToken = tMember.token;

    const [trialPlan] = await db
      .select()
      .from(subscriptionPlans)
      .where(eq(subscriptionPlans.code, 'FREE_TRIAL'))
      .limit(1);
    const [legacyPlan] = await db
      .select()
      .from(subscriptionPlans)
      .where(eq(subscriptionPlans.code, 'LEGACY_ACTIVE'))
      .limit(1);
    assert.ok(trialPlan && legacyPlan, 'Seeded system plans must exist');
    freeTrialPlanId = trialPlan.id;
    legacyPlanId = legacyPlan.id;

    // Select distinct subsets from SUPPORTED_ENTITLEMENT_CATALOG so assign/renew entitlement deltas are observable
    starterDefaultEntitlements = SUPPORTED_ENTITLEMENT_CATALOG.slice(0, 3).map((p) => ({
      productKey: p.productKey,
      moduleKey: p.moduleKey,
    }));
    proDefaultEntitlements = SUPPORTED_ENTITLEMENT_CATALOG.map((p) => ({
      productKey: p.productKey,
      moduleKey: p.moduleKey,
    }));

    starterPlanCode = `P1C4B3_STARTER_${Date.now().toString(36).toUpperCase()}`;
    const starterPlan = await platformPlanAdminService.createPlan({
      code: starterPlanCode,
      name: 'P1C4B3 Starter',
      description: 'Starter plan for 1C.4b.3 tests',
      isActive: true,
      isPublic: true,
      isDefaultTrial: false,
      trialDays: 14,
      currency: 'USD',
      priceMonthlyCents: 1900,
      priceYearlyCents: 19000,
      defaultEntitlements: starterDefaultEntitlements,
      reason: 'Seed starter plan for Phase 1C.4b.3 integration tests',
      actor: {
        userId: platformOwnerId,
        email: platformOwnerEmail,
        platformRole: 'PLATFORM_OWNER',
      },
    });
    starterPlanId = starterPlan.id;
    createdPlanIds.push(starterPlanId);

    proPlanCode = `P1C4B3_PRO_${Date.now().toString(36).toUpperCase()}`;
    const proPlan = await platformPlanAdminService.createPlan({
      code: proPlanCode,
      name: 'P1C4B3 Pro',
      description: 'Pro plan for 1C.4b.3 tests',
      isActive: true,
      isPublic: true,
      isDefaultTrial: false,
      trialDays: 21,
      currency: 'USD',
      priceMonthlyCents: 4900,
      priceYearlyCents: 49000,
      defaultEntitlements: proDefaultEntitlements,
      reason: 'Seed pro plan for Phase 1C.4b.3 integration tests',
      actor: {
        userId: platformOwnerId,
        email: platformOwnerEmail,
        platformRole: 'PLATFORM_OWNER',
      },
    });
    proPlanId = proPlan.id;
    createdPlanIds.push(proPlanId);

    inactivePlanCode = `P1C4B3_INACTIVE_${Date.now().toString(36).toUpperCase()}`;
    const inactPlan = await platformPlanAdminService.createPlan({
      code: inactivePlanCode,
      name: 'P1C4B3 Inactive',
      description: 'Inactive commercial plan',
      isActive: false,
      isPublic: false,
      isDefaultTrial: false,
      trialDays: 0,
      currency: 'USD',
      priceMonthlyCents: 2900,
      priceYearlyCents: 29000,
      defaultEntitlements: proDefaultEntitlements,
      reason: 'Seed inactive plan for Phase 1C.4b.3 negative tests',
      actor: {
        userId: platformOwnerId,
        email: platformOwnerEmail,
        platformRole: 'PLATFORM_OWNER',
      },
    });
    inactivePlanId = inactPlan.id;
    createdPlanIds.push(inactivePlanId);

    orgBaseId = await createOrgViaApi(tenantOwnerToken, 'Lifecycle Base Org');
    await addMemberRole(orgBaseId, tenantAdminId, 'admin');
    await addMemberRole(orgBaseId, tenantMemberId, 'member');

    unrelatedSuspendedOrgId = await createOrgViaApi(tenantOwnerToken, 'Unrelated Suspended Org');
    await db
      .update(organizations)
      .set({ status: 'SUSPENDED', suspendedAt: new Date() })
      .where(eq(organizations.id, unrelatedSuspendedOrgId));
  });

  after(async () => {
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
      await db
        .delete(platformGlobalAuditLogs)
        .where(
          and(
            eq(platformGlobalAuditLogs.targetType, 'PLAN'),
            inArray(platformGlobalAuditLogs.targetId, createdPlanIds)
          )
        );
      await db
        .delete(subscriptionPlans)
        .where(inArray(subscriptionPlans.id, createdPlanIds));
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

  describe('1. Authorization, Validation & X-Organization-ID Context Independence', () => {
    it('Rejects 401/403 for unauthenticated, inactive PO, demoted PO, and tenant roles', async () => {
      const endpoints = [
        {
          method: 'GET',
          path: `/api/v1/platform/admin/organizations/${orgBaseId}/subscriptions`,
          body: undefined,
        },
        {
          method: 'POST',
          path: `/api/v1/platform/admin/organizations/${orgBaseId}/subscription/assign-plan`,
          body: { planId: starterPlanId, billingCycle: 'MONTHLY', reason: 'Auth test assign' },
        },
        {
          method: 'POST',
          path: `/api/v1/platform/admin/organizations/${orgBaseId}/subscription/renew`,
          body: { billingCycle: 'MONTHLY', reason: 'Auth test renew' },
        },
        {
          method: 'POST',
          path: `/api/v1/platform/admin/organizations/${orgBaseId}/subscription/cancel`,
          body: { reason: 'Auth test cancel' },
        },
        {
          method: 'POST',
          path: `/api/v1/platform/admin/organizations/${orgBaseId}/subscription/schedule-cancel`,
          body: { reason: 'Auth test schedule cancel' },
        },
        {
          method: 'POST',
          path: `/api/v1/platform/admin/organizations/${orgBaseId}/subscription/suspend`,
          body: { reason: 'Auth test suspend' },
        },
        {
          method: 'POST',
          path: `/api/v1/platform/admin/organizations/${orgBaseId}/subscription/restore`,
          body: { reason: 'Auth test restore' },
        },
      ];

      for (const ep of endpoints) {
        const noAuth = await fetch(`${baseUrl}${ep.path}`, {
          method: ep.method,
          headers: { 'Content-Type': 'application/json' },
          body: ep.body ? JSON.stringify(ep.body) : undefined,
        });
        assert.equal(noAuth.status, 401, `${ep.method} ${ep.path} must return 401 without token`);

        const inactive = await fetch(`${baseUrl}${ep.path}`, {
          method: ep.method,
          headers: makeAuthHeaders(inactivePlatformOwnerToken, orgBaseId),
          body: ep.body ? JSON.stringify(ep.body) : undefined,
        });
        assert.equal(
          inactive.status,
          401,
          `${ep.method} ${ep.path} must return 401 for suspended PO`
        );

        for (const [label, tok] of [
          ['tenantOwner', tenantOwnerToken],
          ['tenantAdmin', tenantAdminToken],
          ['tenantMember', tenantMemberToken],
          ['demotedPO', demotedPlatformOwnerToken],
        ] as const) {
          const forbidden = await fetch(`${baseUrl}${ep.path}`, {
            method: ep.method,
            headers: makeAuthHeaders(tok, orgBaseId),
            body: ep.body ? JSON.stringify(ep.body) : undefined,
          });
          assert.equal(
            forbidden.status,
            403,
            `${ep.method} ${ep.path} must return 403 for ${label}`
          );
        }
      }
    });

    it('Allows active Platform Owner without X-Organization-ID and ignores unrelated suspended X-Organization-ID', async () => {
      const noHeader = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgBaseId}/subscriptions`,
        {
          method: 'GET',
          headers: makeAuthHeaders(platformOwnerToken),
        }
      );
      assert.equal(noHeader.status, 200);
      const noHeaderJson = (await noHeader.json()) as any;
      assert.equal(noHeaderJson.data.organization.id, orgBaseId);
      assert.equal(noHeaderJson.data.integrity.status, 'VALID');
      assert.equal(noHeaderJson.data.effectiveStatus, 'TRIALING');

      const withSuspendedHeader = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgBaseId}/subscriptions?page=1&limit=10`,
        {
          method: 'GET',
          headers: makeAuthHeaders(platformOwnerToken, unrelatedSuspendedOrgId),
        }
      );
      assert.equal(withSuspendedHeader.status, 200);
      const suspendedHeaderJson = (await withSuspendedHeader.json()) as any;
      assert.equal(suspendedHeaderJson.data.organization.id, orgBaseId);
      assert.equal(suspendedHeaderJson.meta.limit, 10);
      assert.equal(suspendedHeaderJson.meta.total, 1);

      const current = suspendedHeaderJson.data.currentSubscription;
      assert.ok(current);
      for (const secretField of [
        'entitlementsSnapshot',
        'backfillBatchId',
        'overrideReason',
        'createdByUserId',
        'cancellationReason',
        'suspensionReason',
      ]) {
        assert.equal(secretField in current, false, `Must omit ${secretField}`);
      }
    });

    it('Validates input strictly (422) and returns 404/409 for missing organization or missing subscription', async () => {
      const invalidUuid = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/not-a-uuid/subscriptions`,
        { headers: makeAuthHeaders(platformOwnerToken) }
      );
      assert.equal(invalidUuid.status, 422);

      const blankReason = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgBaseId}/subscription/cancel`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({ reason: '   ' }),
        }
      );
      assert.equal(blankReason.status, 422);

      const trialDaysOnMonthly = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgBaseId}/subscription/assign-plan`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({
            planId: starterPlanId,
            billingCycle: 'MONTHLY',
            trialDays: 14,
            reason: 'Invalid trialDays on paid cycle',
          }),
        }
      );
      assert.equal(trialDaysOnMonthly.status, 422);

      const periodEndOnTrial = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgBaseId}/subscription/assign-plan`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({
            planId: freeTrialPlanId,
            billingCycle: 'TRIAL',
            periodEnd: new Date(Date.now() + 86400_000).toISOString(),
            reason: 'Invalid periodEnd on TRIAL cycle',
          }),
        }
      );
      assert.equal(periodEndOnTrial.status, 422);

      const badPeriodWindow = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgBaseId}/subscription/renew`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({
            billingCycle: 'MONTHLY',
            startAt: '2027-02-01T00:00:00.000Z',
            periodEnd: '2027-01-01T00:00:00.000Z',
            reason: 'Invalid periodEnd <= startAt',
          }),
        }
      );
      assert.equal(badPeriodWindow.status, 422);

      const unknownField = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgBaseId}/subscription/cancel`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({ reason: 'Extra field check', bogus: true }),
        }
      );
      assert.equal(unknownField.status, 422);

      const missingOrgId = crypto.randomUUID();
      const notFoundOrg = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${missingOrgId}/subscriptions`,
        { headers: makeAuthHeaders(platformOwnerToken) }
      );
      assert.equal(notFoundOrg.status, 404);

      const bareOrgId = await createBareOrg('Bare Missing Sub Org');
      const inspectMissing = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${bareOrgId}/subscriptions`,
        { headers: makeAuthHeaders(platformOwnerToken) }
      );
      assert.equal(inspectMissing.status, 200);
      const missingJson = (await inspectMissing.json()) as any;
      assert.equal(missingJson.data.integrity.status, 'MISSING');
      assert.equal(missingJson.data.integrity.valid, false);
      assert.equal(missingJson.data.effectiveStatus, 'MISSING');
      assert.equal(missingJson.data.currentSubscription, null);

      const subsCountAfterInspect = await db
        .select()
        .from(organizationSubscriptions)
        .where(eq(organizationSubscriptions.organizationId, bareOrgId));
      assert.equal(subsCountAfterInspect.length, 0, 'Inspection must NOT silently provision');

      for (const action of ['renew', 'cancel', 'schedule-cancel', 'suspend', 'restore']) {
        const res = await fetch(
          `${baseUrl}/api/v1/platform/admin/organizations/${bareOrgId}/subscription/${action}`,
          {
            method: 'POST',
            headers: makeAuthHeaders(platformOwnerToken),
            body: JSON.stringify(
              action === 'renew'
                ? { billingCycle: 'MONTHLY', reason: 'Missing sub check' }
                : { reason: 'Missing sub check' }
            ),
          }
        );
        assert.equal(res.status, 409, `${action} on MISSING sub must return 409`);
      }
    });
  });

  describe('2. Plan Assignment, History Preservation & All-7 Entitlement Synchronization', () => {
    it('Assigns FREE_TRIAL only to zero-history org, then upgrades to MONTHLY while preserving MANUAL_OVERRIDE and ADDON entitlements', async () => {
      const orgId = await createBareOrg('Assign Plan Lifecycle Org');

      // Commercial plan with TRIAL billingCycle -> 409
      const commercialTrialFail = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgId}/subscription/assign-plan`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({
            planId: starterPlanId,
            billingCycle: 'TRIAL',
            reason: 'Only FREE_TRIAL allowed with TRIAL',
          }),
        }
      );
      assert.equal(commercialTrialFail.status, 409);

      // Arbitrary mismatched trialDays on FREE_TRIAL -> 422
      const mismatchedTrialDays = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgId}/subscription/assign-plan`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({
            planId: freeTrialPlanId,
            billingCycle: 'TRIAL',
            trialDays: 99,
            reason: 'Mismatched trialDays',
          }),
        }
      );
      assert.equal(mismatchedTrialDays.status, 422);

      // 1. Valid TRIAL assignment using FREE_TRIAL onto zero-history org
      const assignTrialRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgId}/subscription/assign-plan`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken, unrelatedSuspendedOrgId),
          body: JSON.stringify({
            planId: freeTrialPlanId,
            billingCycle: 'TRIAL',
            reason: 'Initial trial onboarding assignment',
          }),
        }
      );
      assert.equal(assignTrialRes.status, 200);
      const trialJson = (await assignTrialRes.json()) as any;
      assert.equal(trialJson.data.subscription.status, 'TRIALING');
      assert.equal(trialJson.data.subscription.effectiveStatus, 'TRIALING');
      assert.equal(trialJson.data.subscription.planId, freeTrialPlanId);
      assert.equal(trialJson.data.subscription.priceCents, 0);

      const entsAfterTrial = await db
        .select()
        .from(organizationEntitlements)
        .where(eq(organizationEntitlements.organizationId, orgId));
      assert.equal(entsAfterTrial.length, SUPPORTED_ENTITLEMENT_CATALOG.length);
      assert.ok(entsAfterTrial.every((e) => e.source === 'TRIAL'));

      // 2. Reject TRIAL re-assignment once subscription history exists
      const secondTrialRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgId}/subscription/assign-plan`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({
            planId: freeTrialPlanId,
            billingCycle: 'TRIAL',
            reason: 'Attempt illegal second trial',
          }),
        }
      );
      assert.equal(secondTrialRes.status, 409);

      // Inject custom MANUAL_OVERRIDE on index 5 (outside starterDefaultEntitlements!) & ADDON on index 6 (outside starterDefaultEntitlements!)
      const overridePair = SUPPORTED_ENTITLEMENT_CATALOG[5];
      const addonPair = SUPPORTED_ENTITLEMENT_CATALOG[6];
      await db
        .update(organizationEntitlements)
        .set({
          source: 'MANUAL_OVERRIDE',
          isEnabled: true,
          overrideReason: 'VIP override outside plan',
          updatedByUserId: platformOwnerId,
        })
        .where(
          and(
            eq(organizationEntitlements.organizationId, orgId),
            eq(organizationEntitlements.productKey, overridePair.productKey),
            eq(organizationEntitlements.moduleKey, overridePair.moduleKey)
          )
        );
      await db
        .update(organizationEntitlements)
        .set({
          source: 'ADDON',
          isEnabled: true,
          overrideReason: 'Purchased addon module',
          updatedByUserId: platformOwnerId,
        })
        .where(
          and(
            eq(organizationEntitlements.organizationId, orgId),
            eq(organizationEntitlements.productKey, addonPair.productKey),
            eq(organizationEntitlements.moduleKey, addonPair.moduleKey)
          )
        );

      // 3. Assign starterPlanId MONTHLY -> supersedes trial sub, syncs base PLAN keys to starterDefaultEntitlements (first 3 enabled, 4..5 disabled), preserves index 5 MANUAL_OVERRIDE & index 6 ADDON
      const assignPaidRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgId}/subscription/assign-plan`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({
            planId: starterPlanId,
            billingCycle: 'MONTHLY',
            reason: 'Convert organization to Starter Monthly',
          }),
        }
      );
      assert.equal(assignPaidRes.status, 200);
      const paidJson = (await assignPaidRes.json()) as any;
      assert.equal(paidJson.data.subscription.status, 'ACTIVE');
      assert.equal(paidJson.data.subscription.effectiveStatus, 'ACTIVE');
      assert.equal(paidJson.data.subscription.billingCycle, 'MONTHLY');
      assert.equal(paidJson.data.subscription.priceCents, 1900);
      assert.equal(paidJson.data.subscription.planCode, starterPlanCode);

      // Check paginated history: 2 rows, only 1 isCurrent=true, prior row superseded
      const inspectAfterAssign = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgId}/subscriptions?page=1&limit=10`,
        { headers: makeAuthHeaders(platformOwnerToken) }
      );
      assert.equal(inspectAfterAssign.status, 200);
      const histJson = (await inspectAfterAssign.json()) as any;
      assert.equal(histJson.data.history.length, 2);
      assert.equal(histJson.data.history[0].isCurrent, true);
      assert.equal(histJson.data.history[1].isCurrent, false);
      assert.ok(histJson.data.history[1].supersededAt);
      assert.ok(histJson.data.history[1].endedAt);

      // Verify all 7 canonical entitlements
      const entsAfterAssign = await db
        .select()
        .from(organizationEntitlements)
        .where(eq(organizationEntitlements.organizationId, orgId));
      assert.equal(entsAfterAssign.length, SUPPORTED_ENTITLEMENT_CATALOG.length);
      const entMap = new Map(
        entsAfterAssign.map((e) => [`${e.productKey}:${e.moduleKey}`, e])
      );
      for (const pair of SUPPORTED_ENTITLEMENT_CATALOG.slice(0, 3)) {
        const row = entMap.get(`${pair.productKey}:${pair.moduleKey}`);
        assert.equal(row?.source, 'PLAN');
        assert.equal(row?.isEnabled, true);
      }
      for (const pair of SUPPORTED_ENTITLEMENT_CATALOG.slice(3, 5)) {
        const row = entMap.get(`${pair.productKey}:${pair.moduleKey}`);
        assert.equal(row?.source, 'PLAN');
        assert.equal(row?.isEnabled, false);
      }
      const preservedOverride = entMap.get(`${overridePair.productKey}:${overridePair.moduleKey}`);
      assert.equal(preservedOverride?.source, 'MANUAL_OVERRIDE');
      assert.equal(preservedOverride?.isEnabled, true);
      const preservedAddon = entMap.get(`${addonPair.productKey}:${addonPair.moduleKey}`);
      assert.equal(preservedAddon?.source, 'ADDON');
      assert.equal(preservedAddon?.isEnabled, true);

      // 4. Reject inactive plan, LEGACY_ACTIVE target plan, FREE_TRIAL with MONTHLY, and non-existent plan
      for (const [label, body, expectedStatus] of [
        [
          'inactive plan',
          { planId: inactivePlanId, billingCycle: 'MONTHLY', reason: 'Bad inactive plan' },
          409,
        ],
        [
          'LEGACY_ACTIVE system plan',
          { planId: legacyPlanId, billingCycle: 'MONTHLY', reason: 'Bad legacy plan' },
          409,
        ],
        [
          'FREE_TRIAL with MONTHLY',
          { planId: freeTrialPlanId, billingCycle: 'MONTHLY', reason: 'Bad trial paid' },
          409,
        ],
        [
          'non-existent plan',
          { planId: crypto.randomUUID(), billingCycle: 'MONTHLY', reason: 'Missing plan' },
          404,
        ],
      ] as const) {
        const res = await fetch(
          `${baseUrl}/api/v1/platform/admin/organizations/${orgId}/subscription/assign-plan`,
          {
            method: 'POST',
            headers: makeAuthHeaders(platformOwnerToken),
            body: JSON.stringify(body),
          }
        );
        assert.equal(res.status, expectedStatus, `${label} must return ${expectedStatus}`);
      }
    });

    it('Rejects renew and schedule-cancel on perpetual LEGACY_ACTIVE organization subscriptions cleanly', async () => {
      const legacyOrgId = await createBareOrg('Synthetic Legacy Org');
      const now = new Date();
      await db.insert(organizationSubscriptions).values({
        organizationId: legacyOrgId,
        planId: legacyPlanId,
        planCodeSnapshot: 'LEGACY_ACTIVE',
        planNameSnapshot: 'Legacy Active',
        billingCycle: 'LEGACY',
        currencySnapshot: 'USD',
        priceCentsSnapshot: 0,
        trialDaysSnapshot: 0,
        entitlementsSnapshot: SUPPORTED_ENTITLEMENT_CATALOG.map((p) => ({
          productKey: p.productKey,
          moduleKey: p.moduleKey,
        })),
        status: 'ACTIVE',
        isCurrent: true,
        currentPeriodStart: now,
        currentPeriodEnd: null,
        cancelAtPeriodEnd: false,
      });
      await db.insert(organizationEntitlements).values(
        SUPPORTED_ENTITLEMENT_CATALOG.map((p) => ({
          organizationId: legacyOrgId,
          productKey: p.productKey,
          moduleKey: p.moduleKey,
          isEnabled: true,
          source: 'PLAN' as const,
        }))
      );

      const renewSameRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${legacyOrgId}/subscription/renew`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({
            billingCycle: 'MONTHLY',
            reason: 'Attempt renew legacy sub directly',
          }),
        }
      );
      assert.equal(renewSameRes.status, 409);

      const schedCancelRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${legacyOrgId}/subscription/schedule-cancel`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({ reason: 'Perpetual schedule cancel forbidden' }),
        }
      );
      assert.equal(schedCancelRes.status, 409);
    });
  });

  describe('3. Renewal, Snapshot Immutability & Renewal Transitions', () => {
    it('Renews from TRIALING, ACTIVE, EXPIRED, and CANCELLED, preserves existing snapshots on plan edits, and rejects SUSPENDED/FREE_TRIAL renewals', async () => {
      const mutableCode = `P1C4B3_MUT_${Date.now().toString(36).toUpperCase()}`;
      const mutablePlan = await platformPlanAdminService.createPlan({
        code: mutableCode,
        name: 'Mutable Initial Name',
        description: 'Snapshot immutability plan',
        isActive: true,
        isPublic: true,
        isDefaultTrial: false,
        trialDays: 14,
        currency: 'USD',
        priceMonthlyCents: 1000,
        priceYearlyCents: 10000,
        defaultEntitlements: starterDefaultEntitlements,
        reason: 'Create mutable plan for snapshot test',
        actor: {
          userId: platformOwnerId,
          email: platformOwnerEmail,
          platformRole: 'PLATFORM_OWNER',
        },
      });
      createdPlanIds.push(mutablePlan.id);

      const trialOrgId = await createOrgViaApi(tenantOwnerToken, 'Trial Renew Org');
      const renewFreeTrialFail = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${trialOrgId}/subscription/renew`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({
            billingCycle: 'MONTHLY',
            reason: 'Cannot renew FREE_TRIAL directly without commercial planId',
          }),
        }
      );
      assert.equal(renewFreeTrialFail.status, 409);

      const renewFromTrialRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${trialOrgId}/subscription/renew`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({
            planId: mutablePlan.id,
            billingCycle: 'MONTHLY',
            reason: 'Convert trial to active via renew',
          }),
        }
      );
      assert.equal(renewFromTrialRes.status, 200);
      const sub1 = ((await renewFromTrialRes.json()) as any).data.subscription;
      assert.equal(sub1.status, 'ACTIVE');
      assert.equal(sub1.priceCents, 1000);
      assert.equal(sub1.planName, 'Mutable Initial Name');

      await platformPlanAdminService.updatePlan({
        planId: mutablePlan.id,
        name: 'Mutable Updated Name',
        priceMonthlyCents: 2500,
        reason: 'Price increase after initial renewal',
        actor: {
          userId: platformOwnerId,
          email: platformOwnerEmail,
          platformRole: 'PLATFORM_OWNER',
        },
      });

      const inspectBeforeSecondRenew = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${trialOrgId}/subscriptions`,
        { headers: makeAuthHeaders(platformOwnerToken) }
      );
      const subBeforeRenew = ((await inspectBeforeSecondRenew.json()) as any).data
        .currentSubscription;
      assert.equal(subBeforeRenew.priceCents, 1000);
      assert.equal(subBeforeRenew.planName, 'Mutable Initial Name');

      const renewActiveRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${trialOrgId}/subscription/renew`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({
            billingCycle: 'MONTHLY',
            reason: 'Next cycle renewal picking up updated plan pricing',
          }),
        }
      );
      assert.equal(renewActiveRes.status, 200);
      const sub2 = ((await renewActiveRes.json()) as any).data.subscription;
      assert.equal(sub2.priceCents, 2500);
      assert.equal(sub2.planName, 'Mutable Updated Name');
      assert.equal(
        new Date(sub2.currentPeriodStart).getTime(),
        new Date(sub1.currentPeriodEnd).getTime(),
        'Active non-cancelling renewal starts seamlessly from previous currentPeriodEnd'
      );

      const pastStart = new Date(Date.now() - 40 * 86400_000);
      const pastEnd = new Date(Date.now() - 10 * 86400_000);
      await db
        .update(organizationSubscriptions)
        .set({
          status: 'EXPIRED',
          currentPeriodStart: pastStart,
          currentPeriodEnd: pastEnd,
          endedAt: pastEnd,
        })
        .where(eq(organizationSubscriptions.id, sub2.id));

      const renewExpiredRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${trialOrgId}/subscription/renew`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({
            planId: proPlanId,
            billingCycle: 'YEARLY',
            reason: 'Renew expired subscription',
          }),
        }
      );
      assert.equal(renewExpiredRes.status, 200);
      const sub3 = ((await renewExpiredRes.json()) as any).data.subscription;
      assert.equal(sub3.status, 'ACTIVE');
      assert.equal(sub3.billingCycle, 'YEARLY');
      assert.equal(sub3.endedAt, null);

      const cancelRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${trialOrgId}/subscription/cancel`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({ reason: 'Temporary cancellation before win-back renew' }),
        }
      );
      assert.equal(cancelRes.status, 200);

      const renewCancelledRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${trialOrgId}/subscription/renew`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({
            planId: starterPlanId,
            billingCycle: 'MONTHLY',
            reason: 'Win-back renewal from CANCELLED',
          }),
        }
      );
      assert.equal(renewCancelledRes.status, 200);
      const sub4 = ((await renewCancelledRes.json()) as any).data.subscription;
      assert.equal(sub4.status, 'ACTIVE');
      assert.equal(sub4.cancelAtPeriodEnd, false);
      assert.equal(sub4.cancellationEffectiveAt, null);
      assert.equal(sub4.endedAt, null);

      const suspendRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${trialOrgId}/subscription/suspend`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({ reason: 'Suspend before illegal renew check' }),
        }
      );
      assert.equal(suspendRes.status, 200);

      const renewSuspendedFail = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${trialOrgId}/subscription/renew`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({
            planId: starterPlanId,
            billingCycle: 'MONTHLY',
            reason: 'Illegal renew while suspended',
          }),
        }
      );
      assert.equal(renewSuspendedFail.status, 409);

      const restoreRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${trialOrgId}/subscription/restore`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({ reason: 'Restore to test inactive plan renewal rejection' }),
        }
      );
      assert.equal(restoreRes.status, 200);

      const renewInactiveFail = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${trialOrgId}/subscription/renew`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({
            planId: inactivePlanId,
            billingCycle: 'MONTHLY',
            reason: 'Illegal renew onto inactive plan',
          }),
        }
      );
      assert.equal(renewInactiveFail.status, 409);
    });
  });

  describe('4. Cancellation, Scheduled Cancellation, Suspension & Restoration Semantics', () => {
    it('Schedules cancel, evaluates effectiveStatus at exact cancellationEffectiveAt boundary, and rejects double-schedule / already-cancelled', async () => {
      const orgId = await createBareOrg('Cancel Semantics Org');
      const assignRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgId}/subscription/assign-plan`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({
            planId: starterPlanId,
            billingCycle: 'MONTHLY',
            reason: 'Setup active sub for cancellation test',
          }),
        }
      );
      assert.equal(assignRes.status, 200);

      const schedRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgId}/subscription/schedule-cancel`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({ reason: 'Customer opted out at period end' }),
        }
      );
      assert.equal(schedRes.status, 200);
      const schedSub = ((await schedRes.json()) as any).data.subscription;
      assert.equal(schedSub.status, 'ACTIVE');
      assert.equal(schedSub.effectiveStatus, 'ACTIVE');
      assert.equal(schedSub.cancelAtPeriodEnd, true);
      assert.equal(
        schedSub.cancellationEffectiveAt,
        schedSub.currentPeriodEnd,
        'cancellationEffectiveAt must match currentPeriodEnd'
      );

      const [dbRow] = await db
        .select()
        .from(organizationSubscriptions)
        .where(eq(organizationSubscriptions.id, schedSub.id));
      const boundaryMs = new Date(schedSub.cancellationEffectiveAt).getTime();
      assert.equal(
        evaluateEffectiveSubscriptionStatus(dbRow, boundaryMs - 1).effectiveStatus,
        'ACTIVE'
      );
      assert.equal(
        evaluateEffectiveSubscriptionStatus(dbRow, boundaryMs).effectiveStatus,
        'CANCELLED'
      );

      const inspectAtBoundary = await platformSubscriptionAdminService.getOrganizationSubscriptions(
        orgId,
        { now: new Date(boundaryMs) }
      );
      assert.equal(inspectAtBoundary.data.effectiveStatus, 'CANCELLED');

      const doubleSched = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgId}/subscription/schedule-cancel`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({ reason: 'Second schedule cancel must fail' }),
        }
      );
      assert.equal(doubleSched.status, 409);

      const immCancel = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgId}/subscription/cancel`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({ reason: 'Immediate termination requested' }),
        }
      );
      assert.equal(immCancel.status, 200);
      const cancelledSub = ((await immCancel.json()) as any).data.subscription;
      assert.equal(cancelledSub.status, 'CANCELLED');
      assert.equal(cancelledSub.effectiveStatus, 'CANCELLED');
      assert.equal(cancelledSub.cancelAtPeriodEnd, false);
      assert.ok(cancelledSub.endedAt);

      const secondCancel = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgId}/subscription/cancel`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({ reason: 'Duplicate cancel reject' }),
        }
      );
      assert.equal(secondCancel.status, 409);
    });

    it('Suspends and restores before/after expiry and honors scheduled cancellation precedence over expiry', async () => {
      const trialOrgId = await createOrgViaApi(tenantOwnerToken, 'Suspend Trial Restore Org');
      const suspTrialRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${trialOrgId}/subscription/suspend`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({ reason: 'Billing risk review on trial' }),
        }
      );
      assert.equal(suspTrialRes.status, 200);
      const suspTrialJson = (await suspTrialRes.json()) as any;
      assert.equal(suspTrialJson.data.subscription.status, 'SUSPENDED');
      assert.equal(suspTrialJson.data.subscription.preSuspensionStatus, 'TRIALING');
      assert.equal(suspTrialJson.data.organization.status, 'ACTIVE');

      const doubleSusp = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${trialOrgId}/subscription/suspend`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({ reason: 'Double suspend fail' }),
        }
      );
      assert.equal(doubleSusp.status, 409);

      const restoreTrialRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${trialOrgId}/subscription/restore`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({ reason: 'Review passed' }),
        }
      );
      assert.equal(restoreTrialRes.status, 200);
      const restTrialJson = (await restoreTrialRes.json()) as any;
      assert.equal(restTrialJson.data.subscription.status, 'TRIALING');
      assert.equal(restTrialJson.data.subscription.preSuspensionStatus, null);
      assert.equal(restTrialJson.data.subscription.suspendedAt, null);

      const doubleRestore = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${trialOrgId}/subscription/restore`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({ reason: 'Already restored fail' }),
        }
      );
      assert.equal(doubleRestore.status, 409);

      // Suspend ACTIVE with scheduled cancel, restore BEFORE expiry -> preserves cancelAtPeriodEnd
      const activeSchedOrgId = await createBareOrg('Restore Preserves Schedule Org');
      const assignRes = await platformSubscriptionAdminService.assignPlan({
        organizationId: activeSchedOrgId,
        planId: starterPlanId,
        billingCycle: 'MONTHLY',
        startAt: new Date(Date.now() - 10 * 86400_000),
        periodEnd: new Date(Date.now() + 20 * 86400_000),
        reason: 'Setup scheduled cancel restore check',
        actor: { userId: platformOwnerId, email: platformOwnerEmail, platformRole: 'PLATFORM_OWNER' },
      });
      await platformSubscriptionAdminService.scheduleSubscriptionCancellation({
        organizationId: activeSchedOrgId,
        reason: 'Schedule cancel before suspend',
        actor: { userId: platformOwnerId, email: platformOwnerEmail, platformRole: 'PLATFORM_OWNER' },
      });
      await platformSubscriptionAdminService.suspendSubscription({
        organizationId: activeSchedOrgId,
        reason: 'Temporary hold',
        actor: { userId: platformOwnerId, email: platformOwnerEmail, platformRole: 'PLATFORM_OWNER' },
      });
      const restoredWithSched = await platformSubscriptionAdminService.restoreSubscription({
        organizationId: activeSchedOrgId,
        reason: 'Hold cleared before boundary',
        actor: { userId: platformOwnerId, email: platformOwnerEmail, platformRole: 'PLATFORM_OWNER' },
      });
      assert.equal(restoredWithSched.subscription.status, 'ACTIVE');
      assert.equal(restoredWithSched.subscription.cancelAtPeriodEnd, true);
      assert.equal(
        new Date(restoredWithSched.subscription.cancellationEffectiveAt!).getTime(),
        new Date(assignRes.subscription.currentPeriodEnd!).getTime()
      );

      // Suspend then restore AFTER expiry (without scheduled cancel) -> EXPIRED
      const expiredRestoreOrgId = await createBareOrg('Restore After Expiry Org');
      const startPast = new Date(Date.now() - 40 * 86400_000);
      const endFutureDuringSuspend = new Date(Date.now() + 5 * 86400_000);
      await platformSubscriptionAdminService.assignPlan({
        organizationId: expiredRestoreOrgId,
        planId: starterPlanId,
        billingCycle: 'MONTHLY',
        startAt: startPast,
        periodEnd: endFutureDuringSuspend,
        reason: 'Assign for expiry restore test',
        actor: { userId: platformOwnerId, email: platformOwnerEmail, platformRole: 'PLATFORM_OWNER' },
      });
      await platformSubscriptionAdminService.suspendSubscription({
        organizationId: expiredRestoreOrgId,
        reason: 'Suspend while still active',
        actor: { userId: platformOwnerId, email: platformOwnerEmail, platformRole: 'PLATFORM_OWNER' },
      });
      const afterBoundary = new Date(endFutureDuringSuspend.getTime() + 60_000);
      const restoredExpired = await platformSubscriptionAdminService.restoreSubscription({
        organizationId: expiredRestoreOrgId,
        now: afterBoundary,
        reason: 'Restore after period end passed',
        actor: { userId: platformOwnerId, email: platformOwnerEmail, platformRole: 'PLATFORM_OWNER' },
      });
      assert.equal(restoredExpired.subscription.status, 'EXPIRED');
      assert.equal(
        restoredExpired.subscription.endedAt?.toISOString(),
        endFutureDuringSuspend.toISOString()
      );

      // Equal boundary timestamp: scheduled cancellationEffectiveAt === currentPeriodEnd
      // When restored at now >= boundary, CANCELLED wins over EXPIRED
      await platformSubscriptionAdminService.suspendSubscription({
        organizationId: activeSchedOrgId,
        reason: 'Suspend scheduled-cancel org',
        actor: { userId: platformOwnerId, email: platformOwnerEmail, platformRole: 'PLATFORM_OWNER' },
      });
      const atScheduledBoundary = new Date(assignRes.subscription.currentPeriodEnd!);
      const restoredCancelledPrecedence = await platformSubscriptionAdminService.restoreSubscription({
        organizationId: activeSchedOrgId,
        now: atScheduledBoundary,
        reason: 'Restore at exact equal boundary -> CANCELLED must win over EXPIRED',
        actor: { userId: platformOwnerId, email: platformOwnerEmail, platformRole: 'PLATFORM_OWNER' },
      });
      assert.equal(restoredCancelledPrecedence.subscription.status, 'CANCELLED');
      assert.equal(
        new Date(restoredCancelledPrecedence.subscription.endedAt!).getTime(),
        atScheduledBoundary.getTime()
      );
      assert.equal(restoredCancelledPrecedence.subscription.cancelAtPeriodEnd, false);
    });

    it('Keeps organization operational status independent from subscription suspension/cancellation', async () => {
      const indepOrgId = await createOrgViaApi(tenantOwnerToken, 'Org Sub Independence');

      const subSusp = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${indepOrgId}/subscription/suspend`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({ reason: 'Suspend subscription only' }),
        }
      );
      assert.equal(subSusp.status, 200);
      const [orgAfterSubSusp] = await db
        .select()
        .from(organizations)
        .where(eq(organizations.id, indepOrgId));
      assert.equal(orgAfterSubSusp.status, 'ACTIVE');

      const orgSusp = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${indepOrgId}/status`,
        {
          method: 'PATCH',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({ status: 'SUSPENDED', reason: 'Suspend org only' }),
        }
      );
      assert.equal(orgSusp.status, 200);

      const subRestore = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${indepOrgId}/subscription/restore`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({ reason: 'Restore subscription independently' }),
        }
      );
      assert.equal(subRestore.status, 200);
      const restData = ((await subRestore.json()) as any).data;
      assert.equal(restData.subscription.status, 'TRIALING');
      assert.equal(restData.organization.status, 'SUSPENDED');
    });
  });

  describe('5. Corrupt Pre-State Guard & Transactional Global Audit Atomicity', () => {
    it('Reports CORRUPT read-only on GET and fails closed (500) without mutating DB on all lifecycle mutations', async () => {
      const corruptOrgId = await createBareOrg('Corrupt Sub State Org');
      const [corruptRow] = await db
        .insert(organizationSubscriptions)
        .values({
          organizationId: corruptOrgId,
          planId: starterPlanId,
          planCodeSnapshot: starterPlanCode,
          planNameSnapshot: 'P1C4B3 Starter',
          billingCycle: 'MONTHLY',
          currencySnapshot: 'USD',
          priceCentsSnapshot: 1900,
          trialDaysSnapshot: 14,
          entitlementsSnapshot: starterDefaultEntitlements,
          status: 'ACTIVE',
          isCurrent: true,
          currentPeriodStart: null,
          currentPeriodEnd: null,
          cancelAtPeriodEnd: false,
        })
        .returning();

      const inspectRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${corruptOrgId}/subscriptions`,
        { headers: makeAuthHeaders(platformOwnerToken) }
      );
      assert.equal(inspectRes.status, 200);
      const inspectJson = (await inspectRes.json()) as any;
      assert.equal(inspectJson.data.integrity.status, 'CORRUPT');
      assert.equal(inspectJson.data.integrity.valid, false);
      assert.equal(inspectJson.data.effectiveStatus, 'INVALID');

      const auditBefore = await db
        .select()
        .from(platformGlobalAuditLogs)
        .where(eq(platformGlobalAuditLogs.targetOrganizationId, corruptOrgId));

      for (const ep of [
        {
          path: 'assign-plan',
          body: { planId: starterPlanId, billingCycle: 'MONTHLY', reason: 'Fail corrupt assign' },
        },
        {
          path: 'renew',
          body: { planId: starterPlanId, billingCycle: 'MONTHLY', reason: 'Fail corrupt renew' },
        },
        { path: 'cancel', body: { reason: 'Fail corrupt cancel' } },
        { path: 'schedule-cancel', body: { reason: 'Fail corrupt sched' } },
        { path: 'suspend', body: { reason: 'Fail corrupt suspend' } },
        { path: 'restore', body: { reason: 'Fail corrupt restore' } },
      ]) {
        const res = await fetch(
          `${baseUrl}/api/v1/platform/admin/organizations/${corruptOrgId}/subscription/${ep.path}`,
          {
            method: 'POST',
            headers: makeAuthHeaders(platformOwnerToken),
            body: JSON.stringify(ep.body),
          }
        );
        assert.equal(res.status, 500, `${ep.path} on CORRUPT state must fail closed with 500`);
      }

      const subsAfter = await db
        .select()
        .from(organizationSubscriptions)
        .where(eq(organizationSubscriptions.organizationId, corruptOrgId));
      assert.equal(subsAfter.length, 1);
      assert.equal(subsAfter[0].id, corruptRow.id);
      assert.equal(subsAfter[0].status, 'ACTIVE');

      const auditAfter = await db
        .select()
        .from(platformGlobalAuditLogs)
        .where(eq(platformGlobalAuditLogs.targetOrganizationId, corruptOrgId));
      assert.equal(auditAfter.length, auditBefore.length, 'No audit written when pre-check aborts');
    });

    it('Writes exact SUBSCRIPTION global audit logs and rolls back all DB changes on audit failure across every mutation', async () => {
      const atomicOrgId = await createBareOrg('Audit Atomicity Org');

      const originalRecord = GlobalAuditService.prototype.record;
      try {
        GlobalAuditService.prototype.record = async () => {
          throw new Error('Simulated audit failure');
        };
        const failedAssign = await fetch(
          `${baseUrl}/api/v1/platform/admin/organizations/${atomicOrgId}/subscription/assign-plan`,
          {
            method: 'POST',
            headers: makeAuthHeaders(platformOwnerToken),
            body: JSON.stringify({
              planId: starterPlanId,
              billingCycle: 'MONTHLY',
              reason: 'Rollback test assign',
            }),
          }
        );
        assert.equal(failedAssign.status, 500);
        const rowsAfterFailedAssign = await db
          .select()
          .from(organizationSubscriptions)
          .where(eq(organizationSubscriptions.organizationId, atomicOrgId));
        assert.equal(rowsAfterFailedAssign.length, 0);
        const entsAfterFailedAssign = await db
          .select()
          .from(organizationEntitlements)
          .where(eq(organizationEntitlements.organizationId, atomicOrgId));
        assert.equal(entsAfterFailedAssign.length, 0);
      } finally {
        GlobalAuditService.prototype.record = originalRecord;
      }

      const okAssign = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${atomicOrgId}/subscription/assign-plan`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({
            planId: starterPlanId,
            billingCycle: 'MONTHLY',
            reason: 'Real assign before audit failure checks',
          }),
        }
      );
      assert.equal(okAssign.status, 200);
      const assignedSub = ((await okAssign.json()) as any).data.subscription;

      const [assignAudit] = await db
        .select()
        .from(platformGlobalAuditLogs)
        .where(eq(platformGlobalAuditLogs.targetOrganizationId, atomicOrgId))
        .orderBy(desc(platformGlobalAuditLogs.createdAt))
        .limit(1);
      assert.ok(assignAudit);
      assert.equal(assignAudit.targetType, 'SUBSCRIPTION');
      assert.equal(assignAudit.targetId, assignedSub.id);
      assert.equal(assignAudit.action, 'SUBSCRIPTION_ASSIGNED');
      assert.equal(assignAudit.reason, 'Real assign before audit failure checks');
      assert.equal(assignAudit.actorUserId, platformOwnerId);

      for (const ep of [
        {
          path: 'renew',
          body: { planId: proPlanId, billingCycle: 'YEARLY', reason: 'Rollback renew' },
        },
        { path: 'schedule-cancel', body: { reason: 'Rollback schedule cancel' } },
        { path: 'suspend', body: { reason: 'Rollback suspend' } },
        { path: 'cancel', body: { reason: 'Rollback cancel' } },
      ]) {
        try {
          GlobalAuditService.prototype.record = async () => {
            throw new Error(`Simulated audit failure on ${ep.path}`);
          };
          const res = await fetch(
            `${baseUrl}/api/v1/platform/admin/organizations/${atomicOrgId}/subscription/${ep.path}`,
            {
              method: 'POST',
              headers: makeAuthHeaders(platformOwnerToken),
              body: JSON.stringify(ep.body),
            }
          );
          assert.equal(res.status, 500);
        } finally {
          GlobalAuditService.prototype.record = originalRecord;
        }
      }

      const rowsBeforeSuspend = await db
        .select()
        .from(organizationSubscriptions)
        .where(eq(organizationSubscriptions.organizationId, atomicOrgId));
      assert.equal(rowsBeforeSuspend.length, 1);
      assert.equal(rowsBeforeSuspend[0].status, 'ACTIVE');
      assert.equal(rowsBeforeSuspend[0].planId, starterPlanId);
      assert.equal(rowsBeforeSuspend[0].cancelAtPeriodEnd, false);

      const okSuspend = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${atomicOrgId}/subscription/suspend`,
        {
          method: 'POST',
          headers: makeAuthHeaders(platformOwnerToken),
          body: JSON.stringify({ reason: 'Suspend before restore rollback test' }),
        }
      );
      assert.equal(okSuspend.status, 200);

      try {
        GlobalAuditService.prototype.record = async () => {
          throw new Error('Simulated audit failure on restore');
        };
        const failedRestore = await fetch(
          `${baseUrl}/api/v1/platform/admin/organizations/${atomicOrgId}/subscription/restore`,
          {
            method: 'POST',
            headers: makeAuthHeaders(platformOwnerToken),
            body: JSON.stringify({ reason: 'Rollback restore' }),
          }
        );
        assert.equal(failedRestore.status, 500);
      } finally {
        GlobalAuditService.prototype.record = originalRecord;
      }

      const [stillSuspended] = await db
        .select()
        .from(organizationSubscriptions)
        .where(
          and(
            eq(organizationSubscriptions.organizationId, atomicOrgId),
            eq(organizationSubscriptions.isCurrent, true)
          )
        );
      assert.equal(stillSuspended.status, 'SUSPENDED');
      assert.equal(stillSuspended.preSuspensionStatus, 'ACTIVE');
    });
  });

  describe('6. Concurrency Safety Under Row Locks', () => {
    it('Serializes parallel assign-plan mutations cleanly into a valid single isCurrent=true chain', async () => {
      const concOrgId = await createOrgViaApi(tenantOwnerToken, 'Concurrent Assign Org');

      const [r1, r2] = await Promise.all([
        fetch(
          `${baseUrl}/api/v1/platform/admin/organizations/${concOrgId}/subscription/assign-plan`,
          {
            method: 'POST',
            headers: makeAuthHeaders(platformOwnerToken),
            body: JSON.stringify({
              planId: starterPlanId,
              billingCycle: 'MONTHLY',
              reason: 'Concurrent assign 1',
            }),
          }
        ),
        fetch(
          `${baseUrl}/api/v1/platform/admin/organizations/${concOrgId}/subscription/assign-plan`,
          {
            method: 'POST',
            headers: makeAuthHeaders(platformOwnerToken),
            body: JSON.stringify({
              planId: proPlanId,
              billingCycle: 'YEARLY',
              reason: 'Concurrent assign 2',
            }),
          }
        ),
      ]);

      assert.equal(r1.status, 200);
      assert.equal(r2.status, 200);

      const allSubs = await db
        .select()
        .from(organizationSubscriptions)
        .where(eq(organizationSubscriptions.organizationId, concOrgId));
      const currentRows = allSubs.filter((s) => s.isCurrent);
      assert.equal(allSubs.length, 3);
      assert.equal(currentRows.length, 1);

      const verified = await verifyPersistedOrganizationSubscriptionState(concOrgId, allSubs);
      assert.equal(verified.subscription.id, currentRows[0].id);
    });

    it('Handles concurrent renew + cancel, suspend + restore, and suspend-subscription + suspend-org without corrupt state', async () => {
      const rcOrgId = await createBareOrg('Concurrent Renew Cancel Org');
      await platformSubscriptionAdminService.assignPlan({
        organizationId: rcOrgId,
        planId: starterPlanId,
        billingCycle: 'MONTHLY',
        reason: 'Setup renew vs cancel concurrency',
        actor: { userId: platformOwnerId, email: platformOwnerEmail, platformRole: 'PLATFORM_OWNER' },
      });

      const [renewRes, cancelRes] = await Promise.all([
        fetch(
          `${baseUrl}/api/v1/platform/admin/organizations/${rcOrgId}/subscription/renew`,
          {
            method: 'POST',
            headers: makeAuthHeaders(platformOwnerToken),
            body: JSON.stringify({
              planId: proPlanId,
              billingCycle: 'YEARLY',
              reason: 'Concurrent renew',
            }),
          }
        ),
        fetch(
          `${baseUrl}/api/v1/platform/admin/organizations/${rcOrgId}/subscription/cancel`,
          {
            method: 'POST',
            headers: makeAuthHeaders(platformOwnerToken),
            body: JSON.stringify({ reason: 'Concurrent cancel' }),
          }
        ),
      ]);
      assert.ok([200, 409].includes(renewRes.status));
      assert.equal(cancelRes.status, 200);
      const rcSubs = await db
        .select()
        .from(organizationSubscriptions)
        .where(eq(organizationSubscriptions.organizationId, rcOrgId));
      await verifyPersistedOrganizationSubscriptionState(rcOrgId, rcSubs);

      const srOrgId = await createOrgViaApi(tenantOwnerToken, 'Concurrent Suspend Restore Org');
      const [sRes, resRes] = await Promise.all([
        fetch(
          `${baseUrl}/api/v1/platform/admin/organizations/${srOrgId}/subscription/suspend`,
          {
            method: 'POST',
            headers: makeAuthHeaders(platformOwnerToken),
            body: JSON.stringify({ reason: 'Concurrent suspend' }),
          }
        ),
        fetch(
          `${baseUrl}/api/v1/platform/admin/organizations/${srOrgId}/subscription/restore`,
          {
            method: 'POST',
            headers: makeAuthHeaders(platformOwnerToken),
            body: JSON.stringify({ reason: 'Concurrent restore' }),
          }
        ),
      ]);
      assert.equal(sRes.status, 200);
      assert.ok([200, 409].includes(resRes.status));
      const srSubs = await db
        .select()
        .from(organizationSubscriptions)
        .where(eq(organizationSubscriptions.organizationId, srOrgId));
      await verifyPersistedOrganizationSubscriptionState(srOrgId, srSubs);

      const mixedOrgId = await createOrgViaApi(tenantOwnerToken, 'Concurrent Mixed Suspend Org');
      const [subSuspRes, orgSuspRes] = await Promise.all([
        fetch(
          `${baseUrl}/api/v1/platform/admin/organizations/${mixedOrgId}/subscription/suspend`,
          {
            method: 'POST',
            headers: makeAuthHeaders(platformOwnerToken),
            body: JSON.stringify({ reason: 'Concurrent sub suspend' }),
          }
        ),
        fetch(
          `${baseUrl}/api/v1/platform/admin/organizations/${mixedOrgId}/status`,
          {
            method: 'PATCH',
            headers: makeAuthHeaders(platformOwnerToken),
            body: JSON.stringify({ status: 'SUSPENDED', reason: 'Concurrent org suspend' }),
          }
        ),
      ]);
      assert.equal(subSuspRes.status, 200);
      assert.equal(orgSuspRes.status, 200);
      const [finalOrg] = await db
        .select()
        .from(organizations)
        .where(eq(organizations.id, mixedOrgId));
      assert.equal(finalOrg.status, 'SUSPENDED');
      const mixedSubs = await db
        .select()
        .from(organizationSubscriptions)
        .where(eq(organizationSubscriptions.organizationId, mixedOrgId));
      const mixedVerified = await verifyPersistedOrganizationSubscriptionState(mixedOrgId, mixedSubs);
      assert.equal(mixedVerified.subscription.status, 'SUSPENDED');
      assert.equal(mixedVerified.subscription.preSuspensionStatus, 'TRIALING');
    });
  });
});
