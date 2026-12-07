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
import { evaluateOrganizationSubscription } from '../src/platform/subscriptions/subscriptionEvaluator.service';
import { verifySubscriptionCoverage } from '../src/database/verify-subscription-coverage';
import { GlobalAuditService } from '../src/platform/admin/services/globalAudit.service';

describe('Phase 1C.4b.2 — Subscription Plan Administration', () => {
  let appServer: Server;
  let baseUrl = '';

  const createdUserIds: string[] = [];
  const createdOrgIds: string[] = [];
  const createdPlanIds: string[] = [];

  let platformOwnerId = '';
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
  let commercialPlanId = '';
  let commercialPlanCode = '';
  let suspendedSubPlanId = '';
  let excludedCurrencyPlanId = '';

  let orgWithCommercialSubId = '';
  let orgWithSuspendedSubId = '';

  async function registerAndLogin(prefix: string) {
    const email = `p1c4b2_${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}@tarunaerp.com`;
    const password = 'Password123!';
    const reg = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, firstName: 'P1C4B2', lastName: prefix }),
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

  async function createOrgAs(token: string, name: string): Promise<string> {
    const cleanPart = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 18)
      .replace(/-+$/g, '');
    const slug = `p1c4b2-${cleanPart}-${Date.now().toString(36)}-${Math.random()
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
    await db
      .update(users)
      .set({ platformRole: 'PLATFORM_OWNER' })
      .where(eq(users.id, platformOwnerId));
    platformOwnerToken = generateAccessToken({
      id: platformOwnerId,
      email: po.email,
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
    assert.ok(trialPlan && legacyPlan);
    freeTrialPlanId = trialPlan.id;
    legacyPlanId = legacyPlan.id;

    orgWithCommercialSubId = await createOrgAs(tenantOwnerToken, 'Commercial Sub Org');
    await addMemberRole(orgWithCommercialSubId, tenantAdminId, 'admin');
    await addMemberRole(orgWithCommercialSubId, tenantMemberId, 'member');

    orgWithSuspendedSubId = await createOrgAs(tenantOwnerToken, 'Suspended Sub Plan Org');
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

  describe('1. Authorization & Organization Context Independence', () => {
    it('Rejects 401/403 appropriately and allows valid Platform Owner without or with unrelated X-Organization-ID', async () => {
      const endpoints = [
        { method: 'GET', path: '/api/v1/platform/admin/plans' },
        { method: 'GET', path: `/api/v1/platform/admin/plans/${freeTrialPlanId}` },
        {
          method: 'POST',
          path: '/api/v1/platform/admin/plans',
          body: {
            code: 'AUTH_PROBE_PLAN',
            name: 'Probe',
            currency: 'USD',
            priceMonthlyCents: 100,
            priceYearlyCents: 1000,
            defaultEntitlements: [{ productKey: 'ERP', moduleKey: 'sales' }],
            reason: 'Auth probe',
          },
        },
        {
          method: 'PATCH',
          path: `/api/v1/platform/admin/plans/${freeTrialPlanId}`,
          body: { name: 'Auth Probe', reason: 'Auth probe' },
        },
        {
          method: 'POST',
          path: `/api/v1/platform/admin/plans/${freeTrialPlanId}/activate`,
          body: { reason: 'Auth probe' },
        },
        {
          method: 'POST',
          path: `/api/v1/platform/admin/plans/${freeTrialPlanId}/deactivate`,
          body: { reason: 'Auth probe' },
        },
      ];

      for (const ep of endpoints) {
        const unauth = await fetch(`${baseUrl}${ep.path}`, {
          method: ep.method,
          headers: ep.body ? { 'Content-Type': 'application/json' } : undefined,
          body: ep.body ? JSON.stringify(ep.body) : undefined,
        });
        assert.equal(unauth.status, 401);

        const inactive = await fetch(`${baseUrl}${ep.path}`, {
          method: ep.method,
          headers: {
            Authorization: `Bearer ${inactivePlatformOwnerToken}`,
            ...(ep.body ? { 'Content-Type': 'application/json' } : {}),
          },
          body: ep.body ? JSON.stringify(ep.body) : undefined,
        });
        assert.equal(inactive.status, 401);

        for (const [tok, headersExtra] of [
          [demotedPlatformOwnerToken, {}],
          [tenantOwnerToken, { 'X-Organization-ID': orgWithCommercialSubId }],
          [tenantAdminToken, { 'X-Organization-ID': orgWithCommercialSubId }],
          [tenantMemberToken, { 'X-Organization-ID': orgWithCommercialSubId }],
        ] as Array<[string, Record<string, string>]>) {
          const denied = await fetch(`${baseUrl}${ep.path}`, {
            method: ep.method,
            headers: {
              Authorization: `Bearer ${tok}`,
              ...headersExtra,
              ...(ep.body ? { 'Content-Type': 'application/json' } : {}),
            },
            body: ep.body ? JSON.stringify(ep.body) : undefined,
          });
          assert.equal(denied.status, 403);
        }
      }

      // Valid Platform Owner succeeds without X-Organization-ID AND with bogus X-Organization-ID
      const noHeader = await fetch(`${baseUrl}/api/v1/platform/admin/plans`, {
        headers: { Authorization: `Bearer ${platformOwnerToken}` },
      });
      assert.equal(noHeader.status, 200);

      const bogusHeader = await fetch(
        `${baseUrl}/api/v1/platform/admin/plans/${freeTrialPlanId}`,
        {
          headers: {
            Authorization: `Bearer ${platformOwnerToken}`,
            'X-Organization-ID': '00000000-0000-4000-8000-999999999999',
          },
        }
      );
      assert.equal(bogusHeader.status, 200);
      const detail = ((await bogusHeader.json()) as any).data;
      assert.equal(detail.isSystemPlan, true);
      assert.equal(typeof detail.activeSubscriberCount, 'number');
    });
  });

  describe('2. Input Validation, Reserved Codes & Unknown Fields', () => {
    it('Rejects invalid UUIDs, invalid codes, reserved codes, bad prices/trialDays, invalid currencies/entitlements, blank reasons, unknown fields, and isDefaultTrial/code edits', async () => {
      const badUuid = await fetch(`${baseUrl}/api/v1/platform/admin/plans/not-a-uuid`, {
        headers: { Authorization: `Bearer ${platformOwnerToken}` },
      });
      assert.equal(badUuid.status, 422);

      const missingUuid = await fetch(
        `${baseUrl}/api/v1/platform/admin/plans/${crypto.randomUUID()}`,
        {
          headers: { Authorization: `Bearer ${platformOwnerToken}` },
        }
      );
      assert.equal(missingUuid.status, 404);

      const validBase = {
        code: `P1C4B2_VAL_${Date.now().toString(36).toUpperCase()}`,
        name: 'Validation Plan',
        currency: 'USD',
        priceMonthlyCents: 1000,
        priceYearlyCents: 10000,
        trialDays: 0,
        defaultEntitlements: [{ productKey: 'ERP', moduleKey: 'sales' }],
        reason: 'Validation check',
      };

      // Reserved system codes -> 409
      for (const reserved of ['FREE_TRIAL', 'legacy_active']) {
        const res = await fetch(`${baseUrl}/api/v1/platform/admin/plans`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify({ ...validBase, code: reserved }),
        });
        assert.equal(res.status, 409, `Expected 409 for reserved code ${reserved}`);
      }

      // Invalid payloads -> 422
      const badPayloads: Array<[string, Record<string, unknown>]> = [
        ['invalid code hyphen', { ...validBase, code: 'INVALID-CODE' }],
        ['invalid code leading digit', { ...validBase, code: '1BAD_CODE' }],
        ['negative monthly price', { ...validBase, priceMonthlyCents: -1 }],
        ['fractional price', { ...validBase, priceYearlyCents: 19.99 }],
        ['unsafe int32 price', { ...validBase, priceMonthlyCents: Number.MAX_SAFE_INTEGER }],
        ['negative trialDays', { ...validBase, trialDays: -1 }],
        ['trialDays above 365', { ...validBase, trialDays: 366 }],
        ['unsupported DB currency JPY', { ...validBase, currency: 'JPY' }],
        ['DB-allowed currency GBP excluded from runtime config', { ...validBase, currency: 'GBP' }],
        ['empty defaultEntitlements', { ...validBase, defaultEntitlements: [] }],
        [
          'invalid entitlement pair',
          { ...validBase, defaultEntitlements: [{ productKey: 'ERP', moduleKey: 'unknown' }] },
        ],
        [
          'duplicate entitlement pairs',
          {
            ...validBase,
            defaultEntitlements: [
              { productKey: 'ERP', moduleKey: 'sales' },
              { productKey: 'ERP', moduleKey: 'sales' },
            ],
          },
        ],
        ['missing reason', { ...validBase, reason: undefined }],
        ['blank reason', { ...validBase, reason: '   ' }],
        ['unknown property', { ...validBase, unexpectedFlag: true }],
        ['setting isDefaultTrial true', { ...validBase, isDefaultTrial: true }],
      ];

      for (const [label, payload] of badPayloads) {
        const res = await fetch(`${baseUrl}/api/v1/platform/admin/plans`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify(payload),
        });
        assert.equal(res.status, 422, `Expected 422 for "${label}", got ${res.status}`);
      }

      // PATCH rejecting code update, isDefaultTrial, unknown fields, and empty updates
      for (const [label, patchBody] of [
        ['code mutation', { code: 'RENAMED_CODE', reason: 'Bad update' }],
        ['isDefaultTrial mutation', { isDefaultTrial: true, reason: 'Bad update' }],
        ['isActive via PATCH', { isActive: false, reason: 'Must use deactivate route' }],
        ['unknown property', { foo: 'bar', reason: 'Bad update' }],
        ['no update fields', { reason: 'Only reason provided' }],
      ] as Array<[string, Record<string, unknown>]>) {
        const res = await fetch(`${baseUrl}/api/v1/platform/admin/plans/${freeTrialPlanId}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify(patchBody),
        });
        assert.equal(res.status, 422, `Expected 422 for PATCH "${label}", got ${res.status}`);
      }
    });
  });

  describe('3. System Plan Protection (FREE_TRIAL & LEGACY_ACTIVE)', () => {
    it('Blocks deactivation and structural edits on system plans while allowing safe metadata updates without breaking org provisioning or coverage', async () => {
      // Cannot deactivate FREE_TRIAL or LEGACY_ACTIVE
      for (const sysId of [freeTrialPlanId, legacyPlanId]) {
        const res = await fetch(`${baseUrl}/api/v1/platform/admin/plans/${sysId}/deactivate`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify({ reason: 'Attempt system deactivation' }),
        });
        assert.equal(res.status, 409);
      }

      // Reject structural changes on FREE_TRIAL
      for (const badSysPatch of [
        { currency: 'INR', reason: 'Change system currency' },
        { priceMonthlyCents: 999, reason: 'Change system price' },
        { priceYearlyCents: 999, reason: 'Change system yearly price' },
        { trialDays: 30, reason: 'Change system trial days' },
        {
          defaultEntitlements: [{ productKey: 'ERP', moduleKey: 'sales' }],
          reason: 'Change system entitlements',
        },
      ]) {
        const res = await fetch(`${baseUrl}/api/v1/platform/admin/plans/${freeTrialPlanId}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify(badSysPatch),
        });
        assert.equal(res.status, 409);
      }

      // Reject setting LEGACY_ACTIVE.isPublic = true
      const legacyPublicRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/plans/${legacyPlanId}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify({ isPublic: true, reason: 'Make legacy public' }),
        }
      );
      assert.equal(legacyPublicRes.status, 409);

      // Unchanged protected values + safe metadata edit on FREE_TRIAL must succeed cleanly, then restore
      const [trialBefore] = await db
        .select()
        .from(subscriptionPlans)
        .where(eq(subscriptionPlans.id, freeTrialPlanId));

      try {
        const safeUpdateRes = await fetch(
          `${baseUrl}/api/v1/platform/admin/plans/${freeTrialPlanId}`,
          {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${platformOwnerToken}`,
            },
            body: JSON.stringify({
              name: `${trialBefore.name} (Verified)`,
              currency: trialBefore.currency,
              priceMonthlyCents: trialBefore.priceMonthlyCents,
              priceYearlyCents: trialBefore.priceYearlyCents,
              trialDays: trialBefore.trialDays,
              defaultEntitlements: trialBefore.defaultEntitlements,
              isPublic: false,
              reason: 'Safe display metadata test',
            }),
          }
        );
        assert.equal(safeUpdateRes.status, 200);
        const updatedTrial = ((await safeUpdateRes.json()) as any).data;
        assert.equal(updatedTrial.isPublic, false);

        // New organization provisioning still works and coverage verifier still passes
        await createOrgAs(tenantOwnerToken, 'Post System Meta Edit Org');
        const cov = await verifySubscriptionCoverage(process.env);
        assert.equal(cov.ok, true, `Coverage failed: ${JSON.stringify(cov.failures)}`);
      } finally {
        await db
          .update(subscriptionPlans)
          .set({
            name: trialBefore.name,
            isPublic: trialBefore.isPublic,
            updatedAt: new Date(),
          })
          .where(eq(subscriptionPlans.id, freeTrialPlanId));
        await db
          .delete(platformGlobalAuditLogs)
          .where(
            and(
              eq(platformGlobalAuditLogs.targetType, 'PLAN'),
              eq(platformGlobalAuditLogs.targetId, freeTrialPlanId),
              inArray(platformGlobalAuditLogs.action, ['PLAN_UPDATED'])
            )
          );
      }
    });
  });

  describe('4. Commercial Plan Lifecycle, Subscriber Currency Guard & Snapshot Preservation', () => {
    it('Creates, updates, protects currency with current subscribers (including suspended), preserves snapshots, and supports deactivate/activate', async () => {
      commercialPlanCode = `p1c4b2_pro_${Date.now().toString(36)}`;
      const createRes = await fetch(`${baseUrl}/api/v1/platform/admin/plans`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${platformOwnerToken}`,
          'X-Request-ID': 'p1c4b2-create-corr',
        },
        body: JSON.stringify({
          code: `  ${commercialPlanCode}  `,
          name: 'Commercial Pro Plan',
          description: 'Initial commercial tier',
          currency: 'usd',
          priceMonthlyCents: 4900,
          priceYearlyCents: 49000,
          trialDays: 0,
          defaultEntitlements: [
            { productKey: 'ERP', moduleKey: 'sales' },
            { productKey: 'ERP', moduleKey: 'crm' },
            { productKey: 'ERP', moduleKey: 'purchase' },
            { productKey: 'ERP', moduleKey: 'inventory' },
            { productKey: 'ERP', moduleKey: 'hr' },
          ],
          limits: { maxUsers: 50 },
          isPublic: true,
          reason: 'Launch commercial pro plan',
        }),
      });
      assert.equal(createRes.status, 201);
      const created = ((await createRes.json()) as any).data;
      commercialPlanId = created.id;
      commercialPlanCode = created.code;
      createdPlanIds.push(commercialPlanId);

      assert.equal(created.code, commercialPlanCode.toUpperCase());
      assert.equal(created.currency, 'USD');
      assert.equal(created.trialDays, 0);
      assert.equal(created.isDefaultTrial, false);
      assert.equal(created.isSystemPlan, false);
      assert.equal(created.activeSubscriberCount, 0);

      // Duplicate code returns clean 409
      const dupRes = await fetch(`${baseUrl}/api/v1/platform/admin/plans`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${platformOwnerToken}`,
        },
        body: JSON.stringify({
          code: commercialPlanCode.toLowerCase(),
          name: 'Duplicate',
          currency: 'USD',
          priceMonthlyCents: 100,
          priceYearlyCents: 1000,
          defaultEntitlements: [{ productKey: 'ERP', moduleKey: 'sales' }],
          reason: 'Duplicate check',
        }),
      });
      assert.equal(dupRes.status, 409);

      // Currency CAN change while 0 current subscriptions reference the plan
      const curChangeFreeRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/plans/${commercialPlanId}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify({
            currency: 'INR',
            reason: 'Switch currency before subscribers enroll',
          }),
        }
      );
      assert.equal(curChangeFreeRes.status, 200);
      assert.equal(((await curChangeFreeRes.json()) as any).data.currency, 'INR');

      // Switch back to USD and subscribe orgWithCommercialSubId
      await fetch(`${baseUrl}/api/v1/platform/admin/plans/${commercialPlanId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${platformOwnerToken}`,
        },
        body: JSON.stringify({ currency: 'USD', reason: 'Restore USD before test subscription' }),
      });

      const periodStart = new Date();
      const periodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      const originalSnapshotEnts = created.defaultEntitlements;

      await db
        .update(organizationSubscriptions)
        .set({
          planId: commercialPlanId,
          planCodeSnapshot: commercialPlanCode,
          planNameSnapshot: 'Commercial Pro Plan',
          billingCycle: 'MONTHLY',
          currencySnapshot: 'USD',
          priceCentsSnapshot: 4900,
          trialDaysSnapshot: 0,
          entitlementsSnapshot: originalSnapshotEnts,
          status: 'ACTIVE',
          trialStartsAt: null,
          trialEndsAt: null,
          currentPeriodStart: periodStart,
          currentPeriodEnd: periodEnd,
        })
        .where(eq(organizationSubscriptions.organizationId, orgWithCommercialSubId));

      await db
        .update(organizationEntitlements)
        .set({ source: 'PLAN' })
        .where(eq(organizationEntitlements.organizationId, orgWithCommercialSubId));

      // Also verify a SUSPENDED current subscription blocks currency change on a separate commercial plan
      const suspPlanRes = await fetch(`${baseUrl}/api/v1/platform/admin/plans`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${platformOwnerToken}`,
        },
        body: JSON.stringify({
          code: `P1C4B2_SUSP_${Date.now().toString(36).toUpperCase()}`,
          name: 'Suspended Sub Plan',
          currency: 'USD',
          priceMonthlyCents: 2900,
          priceYearlyCents: 29000,
          defaultEntitlements: [{ productKey: 'ERP', moduleKey: 'sales' }],
          reason: 'Create plan for suspended sub currency guard',
        }),
      });
      assert.equal(suspPlanRes.status, 201);
      suspendedSubPlanId = ((await suspPlanRes.json()) as any).data.id;
      createdPlanIds.push(suspendedSubPlanId);

      const [suspPlanRow] = await db
        .select()
        .from(subscriptionPlans)
        .where(eq(subscriptionPlans.id, suspendedSubPlanId));
      await db
        .update(organizationSubscriptions)
        .set({
          planId: suspendedSubPlanId,
          planCodeSnapshot: suspPlanRow.code,
          planNameSnapshot: suspPlanRow.name,
          billingCycle: 'MONTHLY',
          currencySnapshot: 'USD',
          priceCentsSnapshot: 2900,
          trialDaysSnapshot: 0,
          entitlementsSnapshot: suspPlanRow.defaultEntitlements,
          status: 'SUSPENDED',
          preSuspensionStatus: 'ACTIVE',
          suspendedAt: new Date(),
          trialStartsAt: null,
          trialEndsAt: null,
          currentPeriodStart: periodStart,
          currentPeriodEnd: periodEnd,
        })
        .where(eq(organizationSubscriptions.organizationId, orgWithSuspendedSubId));

      const suspCurrencyBlocked = await fetch(
        `${baseUrl}/api/v1/platform/admin/plans/${suspendedSubPlanId}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify({ currency: 'EUR', reason: 'Attempt currency edit on suspended subscriber' }),
        }
      );
      assert.equal(suspCurrencyBlocked.status, 409);

      // Currency change blocked on commercialPlanId while orgWithCommercialSubId references it
      const curBlocked = await fetch(
        `${baseUrl}/api/v1/platform/admin/plans/${commercialPlanId}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify({ currency: 'EUR', reason: 'Attempt currency edit with active subscriber' }),
        }
      );
      assert.equal(curBlocked.status, 409);

      // Edit prices, name, trialDays, defaultEntitlements on commercialPlanId -> snapshots preserved
      const [subBeforeEdit] = await db
        .select()
        .from(organizationSubscriptions)
        .where(eq(organizationSubscriptions.organizationId, orgWithCommercialSubId));
      const entsBeforeEdit = await db
        .select()
        .from(organizationEntitlements)
        .where(eq(organizationEntitlements.organizationId, orgWithCommercialSubId));

      const editRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/plans/${commercialPlanId}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify({
            name: 'Commercial Pro v2',
            priceMonthlyCents: 6900,
            priceYearlyCents: 69000,
            trialDays: 7,
            defaultEntitlements: [
              ...originalSnapshotEnts,
              { productKey: 'E-COMMERCE', moduleKey: 'ecommerce' },
            ],
            reason: 'Pricing revision for new subscribers',
          }),
        }
      );
      assert.equal(editRes.status, 200);
      const editedPlan = ((await editRes.json()) as any).data;
      assert.equal(editedPlan.activeSubscriberCount, 1);

      // Verify existing subscription snapshots & entitlements unchanged + evaluator passes
      const [subAfterEdit] = await db
        .select()
        .from(organizationSubscriptions)
        .where(eq(organizationSubscriptions.organizationId, orgWithCommercialSubId));
      const entsAfterEdit = await db
        .select()
        .from(organizationEntitlements)
        .where(eq(organizationEntitlements.organizationId, orgWithCommercialSubId));

      assert.deepEqual(subAfterEdit, subBeforeEdit);
      assert.deepEqual(entsAfterEdit, entsBeforeEdit);

      const evalAfterEdit = await evaluateOrganizationSubscription(orgWithCommercialSubId);
      assert.equal(evalAfterEdit.allowed, true);
      assert.equal(evalAfterEdit.subscription?.priceCentsSnapshot, 4900);

      // Deactivate commercial plan while subscribers exist -> succeeds & evaluator still passes!
      const deactRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/plans/${commercialPlanId}/deactivate`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify({ reason: 'Retire v1 plan from new signups' }),
        }
      );
      assert.equal(deactRes.status, 200);
      assert.equal(((await deactRes.json()) as any).data.isActive, false);

      // No-op deactivate -> 409
      const noopDeact = await fetch(
        `${baseUrl}/api/v1/platform/admin/plans/${commercialPlanId}/deactivate`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify({ reason: 'Duplicate deactivate' }),
        }
      );
      assert.equal(noopDeact.status, 409);

      const evalAfterDeact = await evaluateOrganizationSubscription(orgWithCommercialSubId);
      assert.equal(evalAfterDeact.allowed, true);

      // Activate inactive plan -> 200, no-op activate -> 409
      const actRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/plans/${commercialPlanId}/activate`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify({ reason: 'Re-enable plan' }),
        }
      );
      assert.equal(actRes.status, 200);
      assert.equal(((await actRes.json()) as any).data.isActive, true);

      const noopAct = await fetch(
        `${baseUrl}/api/v1/platform/admin/plans/${commercialPlanId}/activate`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify({ reason: 'Duplicate activate' }),
        }
      );
      assert.equal(noopAct.status, 409);

      // List filtering, search, deterministic ordering
      const listRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/plans?isActive=true&isPublic=true&search=${encodeURIComponent(
          commercialPlanCode
        )}`,
        {
          headers: { Authorization: `Bearer ${platformOwnerToken}` },
        }
      );
      assert.equal(listRes.status, 200);
      const listData = (await listRes.json()) as any;
      assert.equal(listData.data.length, 1);
      assert.equal(listData.data[0].id, commercialPlanId);
      assert.equal(listData.data[0].activeSubscriberCount, 1);

      // Inactive plan with runtime-excluded currency (GBP) cannot be activated
      const [excludedPlan] = await db
        .insert(subscriptionPlans)
        .values({
          code: `P1C4B2_GBP_${Date.now().toString(36).toUpperCase()}`,
          name: 'Legacy Inactive GBP Plan',
          currency: 'GBP',
          priceMonthlyCents: 1000,
          priceYearlyCents: 10000,
          trialDays: 0,
          defaultEntitlements: [{ productKey: 'ERP', moduleKey: 'sales' }],
          limits: {},
          isActive: false,
          isDefaultTrial: false,
          isPublic: false,
        })
        .returning();
      excludedCurrencyPlanId = excludedPlan.id;
      createdPlanIds.push(excludedCurrencyPlanId);

      const activateExcluded = await fetch(
        `${baseUrl}/api/v1/platform/admin/plans/${excludedCurrencyPlanId}/activate`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify({ reason: 'Try activating GBP plan' }),
        }
      );
      assert.equal(activateExcluded.status, 422);
    });
  });

  describe('5. Audit Trail, Rollback Atomicity & Concurrency', () => {
    it('Records all PLAN_* audit events cleanly and rolls back create/update/deactivate/activate when audit fails', async () => {
      const audits = await db
        .select()
        .from(platformGlobalAuditLogs)
        .where(
          and(
            eq(platformGlobalAuditLogs.targetType, 'PLAN'),
            eq(platformGlobalAuditLogs.targetId, commercialPlanId)
          )
        )
        .orderBy(desc(platformGlobalAuditLogs.createdAt));

      const actions = audits.map((a) => a.action);
      assert.ok(actions.includes('PLAN_CREATED'));
      assert.ok(actions.includes('PLAN_UPDATED'));
      assert.ok(actions.includes('PLAN_DEACTIVATED'));
      assert.ok(actions.includes('PLAN_ACTIVATED'));
      for (const a of audits) {
        assert.equal(a.targetOrganizationId, null);
        assert.ok(a.reason && a.reason.length > 0);
      }

      const origRecord = GlobalAuditService.prototype.record;
      const rollbackCode = `P1C4B2_RB_${Date.now().toString(36).toUpperCase()}`;
      const [planBefore] = await db
        .select()
        .from(subscriptionPlans)
        .where(eq(subscriptionPlans.id, commercialPlanId));

      GlobalAuditService.prototype.record = async () => {
        throw new Error('Simulated plan audit failure');
      };

      try {
        // Create rollback
        const rbCreate = await fetch(`${baseUrl}/api/v1/platform/admin/plans`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify({
            code: rollbackCode,
            name: 'Should Rollback',
            currency: 'USD',
            priceMonthlyCents: 500,
            priceYearlyCents: 5000,
            defaultEntitlements: [{ productKey: 'ERP', moduleKey: 'sales' }],
            reason: 'Rollback test',
          }),
        });
        assert.equal(rbCreate.status, 500);

        const [notCreated] = await db
          .select()
          .from(subscriptionPlans)
          .where(eq(subscriptionPlans.code, rollbackCode));
        assert.equal(notCreated, undefined);

        // Update rollback
        const rbUpdate = await fetch(
          `${baseUrl}/api/v1/platform/admin/plans/${commercialPlanId}`,
          {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${platformOwnerToken}`,
            },
            body: JSON.stringify({ name: 'Should Not Persist', reason: 'Rollback update' }),
          }
        );
        assert.equal(rbUpdate.status, 500);

        // Deactivate rollback
        const rbDeact = await fetch(
          `${baseUrl}/api/v1/platform/admin/plans/${commercialPlanId}/deactivate`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${platformOwnerToken}`,
            },
            body: JSON.stringify({ reason: 'Rollback deactivate' }),
          }
        );
        assert.equal(rbDeact.status, 500);
      } finally {
        GlobalAuditService.prototype.record = origRecord;
      }

      // Now deactivate cleanly, then test activate rollback
      await fetch(`${baseUrl}/api/v1/platform/admin/plans/${commercialPlanId}/deactivate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${platformOwnerToken}`,
        },
        body: JSON.stringify({ reason: 'Prep for activate rollback' }),
      });

      GlobalAuditService.prototype.record = async () => {
        throw new Error('Simulated activate audit failure');
      };
      try {
        const rbAct = await fetch(
          `${baseUrl}/api/v1/platform/admin/plans/${commercialPlanId}/activate`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${platformOwnerToken}`,
            },
            body: JSON.stringify({ reason: 'Rollback activate' }),
          }
        );
        assert.equal(rbAct.status, 500);
      } finally {
        GlobalAuditService.prototype.record = origRecord;
      }

      const [afterActivateRb] = await db
        .select()
        .from(subscriptionPlans)
        .where(eq(subscriptionPlans.id, commercialPlanId));
      assert.equal(afterActivateRb.isActive, false);
      assert.equal(afterActivateRb.name, planBefore.name);
    });

    it('Serializes concurrent plan creations with the same normalized code cleanly (one 201, one 409) and serializes concurrent updates', async () => {
      const raceCode = `P1C4B2_RACE_${Date.now().toString(36).toUpperCase()}`;

      const [resA, resB] = await Promise.all([
        fetch(`${baseUrl}/api/v1/platform/admin/plans`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify({
            code: `  ${raceCode.toLowerCase()} `,
            name: 'Race Plan A',
            currency: 'USD',
            priceMonthlyCents: 1500,
            priceYearlyCents: 15000,
            defaultEntitlements: [{ productKey: 'ERP', moduleKey: 'sales' }],
            reason: 'Concurrent race A',
          }),
        }),
        fetch(`${baseUrl}/api/v1/platform/admin/plans`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify({
            code: raceCode,
            name: 'Race Plan B',
            currency: 'USD',
            priceMonthlyCents: 1500,
            priceYearlyCents: 15000,
            defaultEntitlements: [{ productKey: 'ERP', moduleKey: 'sales' }],
            reason: 'Concurrent race B',
          }),
        }),
      ]);

      const statuses = [resA.status, resB.status].sort();
      assert.deepEqual(statuses, [201, 409]);

      const [racePlanRow] = await db
        .select()
        .from(subscriptionPlans)
        .where(eq(subscriptionPlans.code, raceCode));
      assert.ok(racePlanRow);
      createdPlanIds.push(racePlanRow.id);

      // Concurrent update + deactivate serialize cleanly via plan advisory lock + FOR UPDATE
      const [updRes, deactRes] = await Promise.all([
        fetch(`${baseUrl}/api/v1/platform/admin/plans/${racePlanRow.id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify({
            name: 'Race Plan Serialized',
            priceMonthlyCents: 2500,
            reason: 'Concurrent update',
          }),
        }),
        fetch(`${baseUrl}/api/v1/platform/admin/plans/${racePlanRow.id}/deactivate`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify({ reason: 'Concurrent deactivate' }),
        }),
      ]);

      assert.equal(updRes.status, 200);
      assert.equal(deactRes.status, 200);

      const [finalRacePlan] = await db
        .select()
        .from(subscriptionPlans)
        .where(eq(subscriptionPlans.id, racePlanRow.id));
      assert.equal(finalRacePlan.name, 'Race Plan Serialized');
      assert.equal(finalRacePlan.priceMonthlyCents, 2500);
      assert.equal(finalRacePlan.isActive, false);

      const raceAudits = await db
        .select()
        .from(platformGlobalAuditLogs)
        .where(
          and(
            eq(platformGlobalAuditLogs.targetType, 'PLAN'),
            eq(platformGlobalAuditLogs.targetId, racePlanRow.id)
          )
        );
      assert.equal(raceAudits.length, 3); // PLAN_CREATED + PLAN_UPDATED + PLAN_DEACTIVATED
    });
  });
});
