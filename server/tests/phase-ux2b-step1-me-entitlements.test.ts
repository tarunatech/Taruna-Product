import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'node:http';
import { and, eq, inArray } from 'drizzle-orm';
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
  subscriptionPlans,
  platformAuditLogs,
  platformGlobalAuditLogs,
  SUPPORTED_ENTITLEMENT_CATALOG,
} from '../src/database/schema';
import { StandardErrorCode } from '../src/platform/contracts/api/api.types';

const FORBIDDEN_ENTITLEMENT_RESPONSE_KEYS = new Set([
  'planCode',
  'planName',
  'planId',
  'planCodeSnapshot',
  'planNameSnapshot',
  'priceCents',
  'priceCentsSnapshot',
  'currency',
  'currencySnapshot',
  'billingCycle',
  'trialDays',
  'trialDaysSnapshot',
  'trialStartsAt',
  'trialEndsAt',
  'currentPeriodStart',
  'currentPeriodEnd',
  'cancellationRequestedAt',
  'cancellationEffectiveAt',
  'cancellationReason',
  'suspensionReason',
  'diagnosticReason',
  'overrideReason',
  'source',
  'entitlementsSnapshot',
  'backfillBatchId',
  'createdByUserId',
  'updatedByUserId',
  'passwordHash',
  'password',
]);

function assertSafeEntitlementPayload(body: any): void {
  const data = body?.data;
  assert.ok(data && typeof data === 'object');
  assert.deepEqual(Object.keys(data).sort(), [
    'effectiveStatus',
    'enforcementEnabled',
    'modules',
    'organizationId',
    'workspaceAccessible',
  ]);
  assert.equal(Array.isArray(data.modules), true);
  assert.equal(data.modules.length, SUPPORTED_ENTITLEMENT_CATALOG.length);
  for (const mod of data.modules) {
    assert.deepEqual(Object.keys(mod).sort(), [
      'isAccessible',
      'isEnabled',
      'moduleKey',
      'productKey',
    ]);
  }

  const walk = (node: unknown, path = 'root'): void => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach((item, idx) => walk(item, `${path}[${idx}]`));
      return;
    }
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      assert.equal(
        FORBIDDEN_ENTITLEMENT_RESPONSE_KEYS.has(k),
        false,
        `Forbidden key "${k}" leaked at ${path}.${k}`
      );
      walk(v, `${path}.${k}`);
    }
  };
  walk(body);
}

async function withEnforcementFlag<T>(
  enabled: boolean,
  fn: () => Promise<T>
): Promise<T> {
  const prev = process.env.SUBSCRIPTION_ENFORCEMENT_ENABLED;
  process.env.SUBSCRIPTION_ENFORCEMENT_ENABLED = enabled ? 'true' : 'false';
  try {
    return await fn();
  } finally {
    if (prev === undefined) {
      delete process.env.SUBSCRIPTION_ENFORCEMENT_ENABLED;
    } else {
      process.env.SUBSCRIPTION_ENFORCEMENT_ENABLED = prev;
    }
  }
}

describe('UX-2B Step 1 — GET /api/v1/me/entitlements (Member Workspace Entitlements)', () => {
  let appServer: Server;
  let baseUrl = '';

  const createdUserIds: string[] = [];
  const createdOrgIds: string[] = [];
  const createdPlanIds: string[] = [];

  let ownerToken = '';
  let memberUserId = '';
  let memberToken = '';
  let outsiderToken = '';

  let orgActiveMixedId = '';
  let orgExpiredId = '';
  let orgMissingId = '';
  let orgInvalidId = '';
  let orgSuspendedId = '';

  async function registerAndLogin(prefix: string) {
    const email = `ux2b1_${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}@tarunaerp.com`;
    const password = 'Password123!';

    const reg = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, firstName: 'UX2B', lastName: prefix }),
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

  async function createOrgAsOwner(name: string): Promise<string> {
    const slug = `ux2b1-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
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

  async function addMember(orgId: string, userId: string, roleSlug: string) {
    const [roleRow] = await db
      .select()
      .from(roles)
      .where(and(eq(roles.organizationId, orgId), eq(roles.slug, roleSlug)))
      .limit(1);
    assert.ok(roleRow, `Missing role ${roleSlug} in org ${orgId}`);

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

    const owner = await registerAndLogin('owner');
    ownerToken = owner.token;

    const member = await registerAndLogin('member');
    memberUserId = member.userId;
    memberToken = member.token;

    const outsider = await registerAndLogin('outsider');
    outsiderToken = outsider.token;

    // Create a commercial paid plan with partial module entitlements (ERP:sales & crm enabled, ERP:inventory disabled, WEBSITE disabled)
    const planCode = `UX2B1_PLAN_${Date.now().toString(36)}`.toUpperCase();
    const [paidPlan] = await db
      .insert(subscriptionPlans)
      .values({
        code: planCode,
        name: 'UX2B1 Partial Plan',
        currency: 'USD',
        priceMonthlyCents: 4900,
        priceYearlyCents: 49000,
        trialDays: 0,
        defaultEntitlements: [
          { productKey: 'ERP', moduleKey: 'sales' },
          { productKey: 'ERP', moduleKey: 'crm' },
        ],
        limits: {},
        isActive: true,
        isDefaultTrial: false,
        isPublic: true,
      })
      .returning();
    createdPlanIds.push(paidPlan.id);

    const day = 24 * 60 * 60 * 1000;
    const nowMs = Date.now();
    const past10d = new Date(nowMs - 10 * day);
    const past2d = new Date(nowMs - 2 * day);
    const future20d = new Date(nowMs + 20 * day);

    // 1. ACTIVE org with ACTIVE paid subscription (only ERP:sales & ERP:crm enabled; others disabled)
    orgActiveMixedId = await createOrgAsOwner('UX2B1 Active Mixed');
    await addMember(orgActiveMixedId, memberUserId, 'member');
    await db
      .update(organizationSubscriptions)
      .set({
        planId: paidPlan.id,
        planCodeSnapshot: paidPlan.code,
        planNameSnapshot: paidPlan.name,
        billingCycle: 'MONTHLY',
        currencySnapshot: 'USD',
        priceCentsSnapshot: 4900,
        trialDaysSnapshot: 0,
        entitlementsSnapshot: paidPlan.defaultEntitlements,
        status: 'ACTIVE',
        trialStartsAt: null,
        trialEndsAt: null,
        currentPeriodStart: past10d,
        currentPeriodEnd: future20d,
      })
      .where(
        and(
          eq(organizationSubscriptions.organizationId, orgActiveMixedId),
          eq(organizationSubscriptions.isCurrent, true)
        )
      );

    for (const pair of SUPPORTED_ENTITLEMENT_CATALOG) {
      const enabled =
        pair.productKey === 'ERP' && (pair.moduleKey === 'sales' || pair.moduleKey === 'crm');
      await db
        .update(organizationEntitlements)
        .set({ isEnabled: enabled, source: 'PLAN' })
        .where(
          and(
            eq(organizationEntitlements.organizationId, orgActiveMixedId),
            eq(organizationEntitlements.productKey, pair.productKey),
            eq(organizationEntitlements.moduleKey, pair.moduleKey)
          )
        );
    }

    // 2. ACTIVE org with EXPIRED subscription
    orgExpiredId = await createOrgAsOwner('UX2B1 Expired Sub');
    await addMember(orgExpiredId, memberUserId, 'member');
    await db
      .update(organizationSubscriptions)
      .set({
        status: 'EXPIRED',
        trialStartsAt: past10d,
        trialEndsAt: past2d,
        currentPeriodStart: past10d,
        currentPeriodEnd: past2d,
        endedAt: past2d,
      })
      .where(
        and(
          eq(organizationSubscriptions.organizationId, orgExpiredId),
          eq(organizationSubscriptions.isCurrent, true)
        )
      );

    // 3. ACTIVE org with MISSING subscription (rows deleted)
    orgMissingId = await createOrgAsOwner('UX2B1 Missing Sub');
    await addMember(orgMissingId, memberUserId, 'member');
    await db
      .delete(organizationEntitlements)
      .where(eq(organizationEntitlements.organizationId, orgMissingId));
    await db
      .delete(organizationSubscriptions)
      .where(eq(organizationSubscriptions.organizationId, orgMissingId));

    // 4. ACTIVE org with INVALID integrity (delete 1 canonical entitlement row)
    orgInvalidId = await createOrgAsOwner('UX2B1 Invalid Sub');
    await addMember(orgInvalidId, memberUserId, 'member');
    await db
      .delete(organizationEntitlements)
      .where(
        and(
          eq(organizationEntitlements.organizationId, orgInvalidId),
          eq(organizationEntitlements.moduleKey, 'website')
        )
      );

    // 5. SUSPENDED organization
    orgSuspendedId = await createOrgAsOwner('UX2B1 Suspended Org');
    await addMember(orgSuspendedId, memberUserId, 'member');
    await db
      .update(organizations)
      .set({ status: 'SUSPENDED' })
      .where(eq(organizations.id, orgSuspendedId));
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
      await db
        .delete(organizationMemberships)
        .where(inArray(organizationMemberships.organizationId, createdOrgIds));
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

  it('Allows ordinary Member and Owner access while rejecting missing org context, unauthenticated, non-member, and SUSPENDED organizations', async () => {
    const unauth = await fetch(`${baseUrl}/api/v1/me/entitlements`, {
      headers: { 'x-organization-id': orgActiveMixedId },
    });
    assert.equal(unauth.status, 401);

    const missingCtx = await fetch(`${baseUrl}/api/v1/me/entitlements`, {
      headers: { Authorization: `Bearer ${memberToken}` },
    });
    assert.equal(missingCtx.status, 400);

    const nonMember = await fetch(`${baseUrl}/api/v1/me/entitlements`, {
      headers: {
        Authorization: `Bearer ${outsiderToken}`,
        'x-organization-id': orgActiveMixedId,
      },
    });
    assert.equal(nonMember.status, 403);

    // Suspended org is rejected by requireOrganization under BOTH enforcement=false and enforcement=true
    for (const flag of [false, true]) {
      await withEnforcementFlag(flag, async () => {
        const suspRes = await fetch(`${baseUrl}/api/v1/me/entitlements`, {
          headers: {
            Authorization: `Bearer ${memberToken}`,
            'x-organization-id': orgSuspendedId,
          },
        });
        assert.equal(suspRes.status, 403);
      });
    }

    // Ordinary Member succeeds on /me/entitlements while remaining blocked from Owner billing recovery
    const memberRes = await fetch(`${baseUrl}/api/v1/me/entitlements`, {
      headers: {
        Authorization: `Bearer ${memberToken}`,
        'x-organization-id': orgActiveMixedId,
      },
    });
    assert.equal(memberRes.status, 200);
    const memberJson = (await memberRes.json()) as any;
    assertSafeEntitlementPayload(memberJson);

    const memberBillingBlocked = await fetch(
      `${baseUrl}/api/v1/organizations/${orgActiveMixedId}/subscription`,
      { headers: { Authorization: `Bearer ${memberToken}` } }
    );
    assert.equal(memberBillingBlocked.status, 403);

    // Tenant Owner also succeeds on /me/entitlements
    const ownerRes = await fetch(`${baseUrl}/api/v1/me/entitlements`, {
      headers: {
        Authorization: `Bearer ${ownerToken}`,
        'x-organization-id': orgActiveMixedId,
      },
    });
    assert.equal(ownerRes.status, 200);
    assertSafeEntitlementPayload(await ownerRes.json());
  });

  it('When enforcement is disabled, reports workspaceAccessible=true and isAccessible=true across active, disabled-module, expired, and missing states while keeping isEnabled accurate', async () => {
    await withEnforcementFlag(false, async () => {
      // 1. Active org with disabled modules (inventory/purchase/hr/ecommerce/website)
      const activeRes = await fetch(`${baseUrl}/api/v1/me/entitlements`, {
        headers: {
          Authorization: `Bearer ${memberToken}`,
          'x-organization-id': orgActiveMixedId,
        },
      });
      assert.equal(activeRes.status, 200);
      const activeJson = (await activeRes.json()) as any;
      assertSafeEntitlementPayload(activeJson);
      assert.equal(activeJson.data.enforcementEnabled, false);
      assert.equal(activeJson.data.workspaceAccessible, true);
      assert.equal(activeJson.data.effectiveStatus, 'ACTIVE');

      const sales = activeJson.data.modules.find((m: any) => m.moduleKey === 'sales');
      const inventory = activeJson.data.modules.find((m: any) => m.moduleKey === 'inventory');
      assert.equal(sales.isEnabled, true);
      assert.equal(sales.isAccessible, true);
      assert.equal(inventory.isEnabled, false);
      assert.equal(inventory.isAccessible, true);

      // 2. Expired subscription
      const expRes = await fetch(`${baseUrl}/api/v1/me/entitlements`, {
        headers: {
          Authorization: `Bearer ${memberToken}`,
          'x-organization-id': orgExpiredId,
        },
      });
      assert.equal(expRes.status, 200);
      const expJson = (await expRes.json()) as any;
      assertSafeEntitlementPayload(expJson);
      assert.equal(expJson.data.enforcementEnabled, false);
      assert.equal(expJson.data.workspaceAccessible, true);
      assert.equal(expJson.data.effectiveStatus, 'EXPIRED');
      assert.ok(expJson.data.modules.every((m: any) => m.isAccessible === true));

      // 3. Missing subscription
      const missRes = await fetch(`${baseUrl}/api/v1/me/entitlements`, {
        headers: {
          Authorization: `Bearer ${memberToken}`,
          'x-organization-id': orgMissingId,
        },
      });
      assert.equal(missRes.status, 200);
      const missJson = (await missRes.json()) as any;
      assertSafeEntitlementPayload(missJson);
      assert.equal(missJson.data.enforcementEnabled, false);
      assert.equal(missJson.data.workspaceAccessible, true);
      assert.equal(missJson.data.effectiveStatus, 'MISSING');
      assert.ok(
        missJson.data.modules.every((m: any) => m.isEnabled === false && m.isAccessible === true)
      );
    });
  });

  it('When enforcement is enabled, mirrors evaluator & requireModule behavior across active, disabled-module, expired, missing, and invalid integrity states without leaking diagnostics', async () => {
    await withEnforcementFlag(true, async () => {
      // 1. Active org with mixed entitlements (sales enabled -> accessible; inventory disabled -> NOT accessible)
      const activeRes = await fetch(`${baseUrl}/api/v1/me/entitlements`, {
        headers: {
          Authorization: `Bearer ${memberToken}`,
          'x-organization-id': orgActiveMixedId,
        },
      });
      assert.equal(activeRes.status, 200);
      const activeJson = (await activeRes.json()) as any;
      assertSafeEntitlementPayload(activeJson);
      assert.equal(activeJson.data.enforcementEnabled, true);
      assert.equal(activeJson.data.workspaceAccessible, true);
      assert.equal(activeJson.data.effectiveStatus, 'ACTIVE');

      const sales = activeJson.data.modules.find((m: any) => m.moduleKey === 'sales');
      const crm = activeJson.data.modules.find((m: any) => m.moduleKey === 'crm');
      const inventory = activeJson.data.modules.find((m: any) => m.moduleKey === 'inventory');
      const website = activeJson.data.modules.find((m: any) => m.moduleKey === 'website');
      assert.deepEqual([sales.isEnabled, sales.isAccessible], [true, true]);
      assert.deepEqual([crm.isEnabled, crm.isAccessible], [true, true]);
      assert.deepEqual([inventory.isEnabled, inventory.isAccessible], [false, false]);
      assert.deepEqual([website.isEnabled, website.isAccessible], [false, false]);

      // 2. Expired subscription denies workspace & modules even if DB entitlement rows were enabled
      const expRes = await fetch(`${baseUrl}/api/v1/me/entitlements`, {
        headers: {
          Authorization: `Bearer ${memberToken}`,
          'x-organization-id': orgExpiredId,
        },
      });
      assert.equal(expRes.status, 200);
      const expJson = (await expRes.json()) as any;
      assertSafeEntitlementPayload(expJson);
      assert.equal(expJson.data.workspaceAccessible, false);
      assert.equal(expJson.data.effectiveStatus, 'EXPIRED');
      assert.ok(expJson.data.modules.every((m: any) => m.isAccessible === false));

      // 3. Missing subscription
      const missRes = await fetch(`${baseUrl}/api/v1/me/entitlements`, {
        headers: {
          Authorization: `Bearer ${memberToken}`,
          'x-organization-id': orgMissingId,
        },
      });
      assert.equal(missRes.status, 200);
      const missJson = (await missRes.json()) as any;
      assertSafeEntitlementPayload(missJson);
      assert.equal(missJson.data.workspaceAccessible, false);
      assert.equal(missJson.data.effectiveStatus, 'MISSING');
      assert.ok(
        missJson.data.modules.every((m: any) => m.isEnabled === false && m.isAccessible === false)
      );

      // 4. Invalid subscription integrity fails closed with 500 SUBSCRIPTION_INTEGRITY_ERROR without leaking diagnosticReason
      const invRes = await fetch(`${baseUrl}/api/v1/me/entitlements`, {
        headers: {
          Authorization: `Bearer ${memberToken}`,
          'x-organization-id': orgInvalidId,
        },
      });
      assert.equal(invRes.status, 500);
      const invBody = (await invRes.json()) as any;
      assert.equal(invBody.success, false);
      assert.equal(invBody.error?.code, StandardErrorCode.SUBSCRIPTION_INTEGRITY_ERROR);
      assert.equal(
        invBody.error?.message,
        'Organization subscription state failed integrity verification.'
      );
      assert.equal(JSON.stringify(invBody).includes('Integrity error:'), false);
      assert.equal(JSON.stringify(invBody).includes('diagnosticReason'), false);
    });
  });

  it('Preserves existing /api/v1/me/permissions RBAC endpoint unchanged', async () => {
    const permsRes = await fetch(`${baseUrl}/api/v1/me/permissions`, {
      headers: {
        Authorization: `Bearer ${memberToken}`,
        'x-organization-id': orgActiveMixedId,
      },
    });
    assert.equal(permsRes.status, 200);
    const body = (await permsRes.json()) as any;
    assert.equal(body.data.organizationId, orgActiveMixedId);
    assert.ok(Array.isArray(body.data.roles));
    assert.ok(Array.isArray(body.data.permissions));
  });
});
