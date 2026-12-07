import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'node:http';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { createApp } from '../src/app';
import { db } from '../src/database/db';
import {
  organizationEntitlements,
  organizationMembershipRoles,
  organizationMemberships,
  organizations,
  organizationSubscriptions,
  platformAuditLogs,
  platformGlobalAuditLogs,
  roles,
  subscriptionPlans,
  SUPPORTED_ENTITLEMENT_CATALOG,
  users,
} from '../src/database/schema';
import { StandardErrorCode } from '../src/platform/contracts/api/api.types';

const FORBIDDEN_HISTORY_KEYS = new Set([
  'id',
  'planId',
  'organizationId',
  'createdByUserId',
  'updatedByUserId',
  'backfillBatchId',
  'entitlementsSnapshot',
  'cancellationReason',
  'suspensionReason',
  'preSuspensionStatus',
  'supersededAt',
  'endedAt',
  'suspendedAt',
  'diagnosticReason',
  'overrideReason',
]);

const EXPECTED_HISTORY_ITEM_KEYS = [
  'billingCycle',
  'cancelAtPeriodEnd',
  'cancellationEffectiveAt',
  'cancellationRequestedAt',
  'createdAt',
  'currency',
  'currentPeriodEnd',
  'currentPeriodStart',
  'isCurrent',
  'planCode',
  'planName',
  'priceCents',
  'status',
  'trialEndsAt',
  'trialStartsAt',
].sort();

function assertSanitizedHistoryItem(item: Record<string, unknown>, pathLabel = 'item') {
  assert.deepEqual(Object.keys(item).sort(), EXPECTED_HISTORY_ITEM_KEYS);
  for (const forbidden of FORBIDDEN_HISTORY_KEYS) {
    assert.equal(
      forbidden in item,
      false,
      `Forbidden internal key "${forbidden}" leaked at ${pathLabel}.${forbidden}`
    );
  }
}

describe('Phase 1C.4c — Tenant Subscription History API Tests', () => {
  let appServer: Server;
  let baseUrl = '';

  const createdUserIds: string[] = [];
  const createdOrgIds: string[] = [];
  const createdPlanIds: string[] = [];

  let ownerUserId = '';
  let ownerToken = '';
  let adminUserId = '';
  let adminToken = '';
  let memberUserId = '';
  let memberToken = '';
  let customRoleUserId = '';
  let customRoleToken = '';
  let suspendedMembershipUserId = '';
  let suspendedMembershipToken = '';
  let secondOwnerUserId = '';
  let secondOwnerToken = '';

  let orgMultiHistoryId = '';
  let orgSuspendedId = '';
  let orgExpiredId = '';
  let orgCancelledId = '';
  let orgSubSuspendedId = '';
  let orgEmptyHistoryId = '';
  let orgOtherTenantId = '';

  let commercialPlanId = '';
  let snapshotOriginalName = '';

  async function registerAndLogin(label: string): Promise<{ userId: string; token: string }> {
    const email = `p1c4c_${label}_${Date.now()}_${Math.random().toString(16).slice(2, 8)}@test.com`;
    const password = 'Password123!';

    const regRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        password,
        firstName: 'Test',
        lastName: label,
      }),
    });
    assert.equal(regRes.status, 201);
    const regData = ((await regRes.json()) as any).data;
    createdUserIds.push(regData.id);

    const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    assert.equal(loginRes.status, 200);
    const loginData = ((await loginRes.json()) as any).data;

    return {
      userId: regData.id,
      token: loginData.accessToken,
    };
  }

  async function createOrgAs(token: string, name: string): Promise<string> {
    const res = await fetch(`${baseUrl}/api/v1/organizations`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name }),
    });
    assert.equal(res.status, 201);
    const orgId = ((await res.json()) as any).data.id;
    createdOrgIds.push(orgId);
    return orgId;
  }

  async function addMemberWithRole(params: {
    organizationId: string;
    userId: string;
    roleSlug?: string;
    customRoleId?: string;
    membershipStatus?: 'ACTIVE' | 'SUSPENDED';
  }) {
    const { organizationId, userId, roleSlug, customRoleId, membershipStatus = 'ACTIVE' } = params;
    const [membership] = await db
      .insert(organizationMemberships)
      .values({
        organizationId,
        userId,
        status: membershipStatus,
        joinedAt: new Date(),
      })
      .returning();

    let resolvedRoleId = customRoleId;
    if (!resolvedRoleId && roleSlug) {
      const [roleRow] = await db
        .select()
        .from(roles)
        .where(and(eq(roles.organizationId, organizationId), eq(roles.slug, roleSlug)))
        .limit(1);
      assert.ok(roleRow, `Missing role "${roleSlug}"`);
      resolvedRoleId = roleRow.id;
    }
    if (resolvedRoleId) {
      await db.insert(organizationMembershipRoles).values({
        membershipId: membership.id,
        roleId: resolvedRoleId,
      });
    }
  }

  before(async () => {
    const app = createApp();
    await new Promise<void>((resolve) => {
      appServer = app.listen(0, () => {
        const addr = appServer.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });

    const owner = await registerAndLogin('owner');
    ownerUserId = owner.userId;
    ownerToken = owner.token;

    const admin = await registerAndLogin('admin');
    adminUserId = admin.userId;
    adminToken = admin.token;

    const member = await registerAndLogin('member');
    memberUserId = member.userId;
    memberToken = member.token;

    const customUser = await registerAndLogin('customowner');
    customRoleUserId = customUser.userId;
    customRoleToken = customUser.token;

    const suspMember = await registerAndLogin('suspmember');
    suspendedMembershipUserId = suspMember.userId;
    suspendedMembershipToken = suspMember.token;

    const secondOwner = await registerAndLogin('owner2');
    secondOwnerUserId = secondOwner.userId;
    secondOwnerToken = secondOwner.token;

    // Synthetic commercial plan for multi-period snapshot tests
    snapshotOriginalName = 'Historical Snapshot Growth';
    const [plan] = await db
      .insert(subscriptionPlans)
      .values({
        code: `P1C4C_HIST_${Date.now()}`,
        name: snapshotOriginalName,
        description: 'Synthetic plan for history snapshot immutability tests',
        currency: 'USD',
        priceMonthlyCents: 4900,
        priceYearlyCents: 49000,
        trialDays: 0,
        defaultEntitlements: [...SUPPORTED_ENTITLEMENT_CATALOG],
        limits: { maxUsers: 25 },
        isActive: true,
        isDefaultTrial: false,
        isPublic: true,
      })
      .returning();
    commercialPlanId = plan.id;
    createdPlanIds.push(plan.id);

    // 1. Multi-period org with non-Owner roles + custom "Owner" role + suspended Owner membership
    orgMultiHistoryId = await createOrgAs(ownerToken, 'Multi History Org');
    await addMemberWithRole({
      organizationId: orgMultiHistoryId,
      userId: adminUserId,
      roleSlug: 'admin',
      membershipStatus: 'ACTIVE',
    });
    await addMemberWithRole({
      organizationId: orgMultiHistoryId,
      userId: memberUserId,
      roleSlug: 'member',
      membershipStatus: 'ACTIVE',
    });

    const [spoofOwnerRole] = await db
      .insert(roles)
      .values({
        organizationId: orgMultiHistoryId,
        name: 'Owner',
        slug: `custom_owner_${Date.now()}`,
        description: 'Custom non-system role named Owner',
        isSystem: false,
      })
      .returning();
    await addMemberWithRole({
      organizationId: orgMultiHistoryId,
      userId: customRoleUserId,
      customRoleId: spoofOwnerRole.id,
      membershipStatus: 'ACTIVE',
    });
    await addMemberWithRole({
      organizationId: orgMultiHistoryId,
      userId: suspendedMembershipUserId,
      roleSlug: 'owner',
      membershipStatus: 'SUSPENDED',
    });

    const baseTime = new Date('2026-01-01T00:00:00.000Z').getTime();
    const initialSubs = await db
      .select()
      .from(organizationSubscriptions)
      .where(eq(organizationSubscriptions.organizationId, orgMultiHistoryId));
    assert.equal(initialSubs.length, 1);
    const trialRow = initialSubs[0];

    // Mark initial trial historical with sensitive internal columns set (to verify stripping)
    await db
      .update(organizationSubscriptions)
      .set({
        isCurrent: false,
        status: 'ACTIVE',
        supersededAt: new Date(baseTime + 15 * 86400000),
        endedAt: new Date(baseTime + 15 * 86400000),
        createdAt: new Date(baseTime),
        cancellationReason: 'Internal superseded note',
        suspensionReason: 'Internal historical suspension note',
        backfillBatchId: 'batch-1c4c-secret',
        createdByUserId: ownerUserId,
      })
      .where(eq(organizationSubscriptions.id, trialRow.id));

    // Insert 2 additional historical rows with identical createdAt to exercise tie-breaker
    const sharedTimestamp = new Date(baseTime + 15 * 86400000);
    await db.insert(organizationSubscriptions).values([
      {
        organizationId: orgMultiHistoryId,
        planId: commercialPlanId,
        planCodeSnapshot: plan.code,
        planNameSnapshot: snapshotOriginalName,
        billingCycle: 'MONTHLY',
        currencySnapshot: 'USD',
        priceCentsSnapshot: 4900,
        trialDaysSnapshot: 0,
        entitlementsSnapshot: [...SUPPORTED_ENTITLEMENT_CATALOG],
        status: 'ACTIVE',
        isCurrent: false,
        cancelAtPeriodEnd: false,
        currentPeriodStart: new Date(baseTime + 15 * 86400000),
        currentPeriodEnd: new Date(baseTime + 45 * 86400000),
        endedAt: new Date(baseTime + 45 * 86400000),
        supersededAt: new Date(baseTime + 45 * 86400000),
        backfillBatchId: 'batch-tie-1',
        createdByUserId: ownerUserId,
        createdAt: sharedTimestamp,
      },
      {
        organizationId: orgMultiHistoryId,
        planId: commercialPlanId,
        planCodeSnapshot: plan.code,
        planNameSnapshot: snapshotOriginalName,
        billingCycle: 'YEARLY',
        currencySnapshot: 'USD',
        priceCentsSnapshot: 49000,
        trialDaysSnapshot: 0,
        entitlementsSnapshot: [...SUPPORTED_ENTITLEMENT_CATALOG],
        status: 'ACTIVE',
        isCurrent: true,
        cancelAtPeriodEnd: true,
        currentPeriodStart: new Date(baseTime + 45 * 86400000),
        currentPeriodEnd: new Date(baseTime + 410 * 86400000),
        cancellationRequestedAt: new Date(baseTime + 60 * 86400000),
        cancellationEffectiveAt: new Date(baseTime + 410 * 86400000),
        cancellationReason: 'Private cancellation reason must stay hidden',
        backfillBatchId: 'batch-current-secret',
        createdByUserId: ownerUserId,
        createdAt: new Date(baseTime + 5000), // Earlier createdAt than sharedTimestamp to prove isCurrent DESC wins first
      },
    ]);

    // Mutate live plan name & monthly price afterwards to verify snapshots stay immutable in history
    await db
      .update(subscriptionPlans)
      .set({
        name: 'Renamed Live Plan Do Not Leak Into Snapshots',
        priceMonthlyCents: 99999,
      })
      .where(eq(subscriptionPlans.id, commercialPlanId));

    // 2. Suspended organization
    orgSuspendedId = await createOrgAs(ownerToken, 'Suspended History Org');
    await db
      .update(organizations)
      .set({ status: 'SUSPENDED' })
      .where(eq(organizations.id, orgSuspendedId));

    // 3. Expired, Cancelled, and Suspended subscription organizations
    orgExpiredId = await createOrgAs(ownerToken, 'Expired History Org');
    await db
      .update(organizationSubscriptions)
      .set({
        status: 'EXPIRED',
        endedAt: new Date(),
      })
      .where(eq(organizationSubscriptions.organizationId, orgExpiredId));

    orgCancelledId = await createOrgAs(ownerToken, 'Cancelled History Org');
    await db
      .update(organizationSubscriptions)
      .set({
        status: 'CANCELLED',
        cancellationRequestedAt: new Date(Date.now() - 86400000),
        cancellationEffectiveAt: new Date(),
        endedAt: new Date(),
        cancellationReason: 'Secret admin cancellation note',
      })
      .where(eq(organizationSubscriptions.organizationId, orgCancelledId));

    orgSubSuspendedId = await createOrgAs(ownerToken, 'Sub Suspended History Org');
    await db
      .update(organizationSubscriptions)
      .set({
        preSuspensionStatus: 'TRIALING',
        status: 'SUSPENDED',
        suspendedAt: new Date(),
        suspensionReason: 'Secret billing compliance hold note',
      })
      .where(eq(organizationSubscriptions.organizationId, orgSubSuspendedId));

    // 4. Empty subscription history org
    orgEmptyHistoryId = await createOrgAs(ownerToken, 'Empty History Org');
    await db
      .delete(organizationEntitlements)
      .where(eq(organizationEntitlements.organizationId, orgEmptyHistoryId));
    await db
      .delete(organizationSubscriptions)
      .where(eq(organizationSubscriptions.organizationId, orgEmptyHistoryId));

    // 5. Cross-tenant org owned by secondOwnerUserId
    orgOtherTenantId = await createOrgAs(secondOwnerToken, 'Second Tenant Org');
    await addMemberWithRole({
      organizationId: orgOtherTenantId,
      userId: ownerUserId,
      roleSlug: 'admin',
      membershipStatus: 'ACTIVE',
    });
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
        .delete(subscriptionPlans)
        .where(inArray(subscriptionPlans.id, createdPlanIds));
    }

    if (createdUserIds.length > 0) {
      await db.delete(users).where(inArray(users.id, createdUserIds));
    }

    if (appServer) {
      await new Promise<void>((resolve) => appServer.close(() => resolve()));
    }
  });

  it('1-3. Allows active Owner, suspended org Owner, and expired/cancelled/suspended sub Owners to read sanitized history', async () => {
    for (const orgId of [
      orgMultiHistoryId,
      orgSuspendedId,
      orgExpiredId,
      orgCancelledId,
      orgSubSuspendedId,
    ]) {
      const res = await fetch(`${baseUrl}/api/v1/organizations/${orgId}/subscription/history`, {
        headers: { Authorization: `Bearer ${ownerToken}` },
      });
      assert.equal(res.status, 200);
      const body = (await res.json()) as any;
      assert.equal(body.success, true);
      assert.ok(Array.isArray(body.data));
      assert.ok(body.data.length >= 1);
      body.data.forEach((row: Record<string, unknown>, idx: number) =>
        assertSanitizedHistoryItem(row, `${orgId}[${idx}]`)
      );
    }
  });

  it('4-9. Rejects Admin, Member, spoofed custom Owner, cross-tenant, inactive membership, and invalid UUID', async () => {
    // 4. Admin
    const adminRes = await fetch(
      `${baseUrl}/api/v1/organizations/${orgMultiHistoryId}/subscription/history`,
      { headers: { Authorization: `Bearer ${adminToken}` } }
    );
    assert.equal(adminRes.status, 403);

    // 5. Member
    const memberRes = await fetch(
      `${baseUrl}/api/v1/organizations/${orgMultiHistoryId}/subscription/history`,
      { headers: { Authorization: `Bearer ${memberToken}` } }
    );
    assert.equal(memberRes.status, 403);

    // 6. Custom role named "Owner" without system slug === "owner"
    const customRes = await fetch(
      `${baseUrl}/api/v1/organizations/${orgMultiHistoryId}/subscription/history`,
      { headers: { Authorization: `Bearer ${customRoleToken}` } }
    );
    assert.equal(customRes.status, 403);

    // 7. Cross-organization (ownerToken is only admin in orgOtherTenantId)
    const crossRes = await fetch(
      `${baseUrl}/api/v1/organizations/${orgOtherTenantId}/subscription/history`,
      { headers: { Authorization: `Bearer ${ownerToken}` } }
    );
    assert.equal(crossRes.status, 403);

    // 8. Inactive/suspended membership
    const inactiveRes = await fetch(
      `${baseUrl}/api/v1/organizations/${orgMultiHistoryId}/subscription/history`,
      { headers: { Authorization: `Bearer ${suspendedMembershipToken}` } }
    );
    assert.equal(inactiveRes.status, 403);

    // 9. Invalid organization UUID
    const badUuidRes = await fetch(
      `${baseUrl}/api/v1/organizations/not-a-valid-uuid/subscription/history`,
      { headers: { Authorization: `Bearer ${ownerToken}` } }
    );
    assert.equal(badUuidRes.status, 400);
  });

  it('10-12. Validates page/limit bounds, applies defaults (1, 10), and accepts max limit 50', async () => {
    // 10. Invalid page & limit -> 422 VALIDATION_ERROR
    for (const qs of ['page=0', 'page=-1', 'page=abc', 'page=1.5', 'limit=0', 'limit=51', 'limit=xyz']) {
      const invalidRes = await fetch(
        `${baseUrl}/api/v1/organizations/${orgMultiHistoryId}/subscription/history?${qs}`,
        { headers: { Authorization: `Bearer ${ownerToken}` } }
      );
      assert.equal(invalidRes.status, 422, `Expected 422 for query "${qs}"`);
      const errBody = (await invalidRes.json()) as any;
      assert.equal(errBody.error.code, StandardErrorCode.VALIDATION_ERROR);
    }

    // 11. Default pagination (page=1, limit=10)
    const defaultRes = await fetch(
      `${baseUrl}/api/v1/organizations/${orgMultiHistoryId}/subscription/history`,
      { headers: { Authorization: `Bearer ${ownerToken}` } }
    );
    assert.equal(defaultRes.status, 200);
    const defaultBody = (await defaultRes.json()) as any;
    assert.deepEqual(defaultBody.meta, {
      page: 1,
      limit: 10,
      total: 3,
      totalPages: 1,
    });

    // 12. Max limit 50 accepted
    const maxLimitRes = await fetch(
      `${baseUrl}/api/v1/organizations/${orgMultiHistoryId}/subscription/history?page=1&limit=50`,
      { headers: { Authorization: `Bearer ${ownerToken}` } }
    );
    assert.equal(maxLimitRes.status, 200);
    const maxBody = (await maxLimitRes.json()) as any;
    assert.equal(maxBody.meta.limit, 50);
  });

  it('13-14. Uses deterministic newest-first ordering, immutable plan snapshots, and pagination without internal leakage', async () => {
    const page1Res = await fetch(
      `${baseUrl}/api/v1/organizations/${orgMultiHistoryId}/subscription/history?page=1&limit=2`,
      { headers: { Authorization: `Bearer ${ownerToken}` } }
    );
    assert.equal(page1Res.status, 200);
    const page1 = (await page1Res.json()) as any;
    assert.deepEqual(page1.meta, { page: 1, limit: 2, total: 3, totalPages: 2 });
    assert.equal(page1.data.length, 2);

    // Item 0 MUST be isCurrent=true regardless of earlier createdAt
    assert.equal(page1.data[0].isCurrent, true);
    assert.equal(page1.data[0].billingCycle, 'YEARLY');
    assert.equal(page1.data[0].planName, snapshotOriginalName);
    assert.equal(page1.data[0].priceCents, 49000);
    assert.equal(page1.data[0].cancelAtPeriodEnd, true);

    // Item 1 MUST be the newer non-current snapshot
    assert.equal(page1.data[1].isCurrent, false);
    assert.equal(page1.data[1].billingCycle, 'MONTHLY');
    assert.equal(page1.data[1].planName, snapshotOriginalName);
    assert.equal(page1.data[1].priceCents, 4900);

    // Page 2 holds the oldest trial record deterministically
    const page2Res = await fetch(
      `${baseUrl}/api/v1/organizations/${orgMultiHistoryId}/subscription/history?page=2&limit=2`,
      { headers: { Authorization: `Bearer ${ownerToken}` } }
    );
    assert.equal(page2Res.status, 200);
    const page2 = (await page2Res.json()) as any;
    assert.equal(page2.data.length, 1);
    assert.equal(page2.data[0].isCurrent, false);
    assert.equal(page2.data[0].billingCycle, 'TRIAL');

    for (const row of [...page1.data, ...page2.data]) {
      assertSanitizedHistoryItem(row);
    }
  });

  it('15-16. Returns empty paginated payload cleanly when empty and keeps DB row counts and records unchanged', async () => {
    const countSnapshot = async () => {
      const [{ subs }] = await db
        .select({ subs: sql<number>`count(*)::int` })
        .from(organizationSubscriptions);
      const [{ ents }] = await db
        .select({ ents: sql<number>`count(*)::int` })
        .from(organizationEntitlements);
      const [{ audits }] = await db
        .select({ audits: sql<number>`count(*)::int` })
        .from(platformGlobalAuditLogs);
      return { subs: Number(subs), ents: Number(ents), audits: Number(audits) };
    };

    const beforeCounts = await countSnapshot();

    const emptyRes = await fetch(
      `${baseUrl}/api/v1/organizations/${orgEmptyHistoryId}/subscription/history`,
      { headers: { Authorization: `Bearer ${ownerToken}` } }
    );
    assert.equal(emptyRes.status, 200);
    const emptyBody = (await emptyRes.json()) as any;
    assert.deepEqual(emptyBody.data, []);
    assert.deepEqual(emptyBody.meta, { page: 1, limit: 10, total: 0, totalPages: 1 });

    // Re-read multi-history org as well
    const repeatRes = await fetch(
      `${baseUrl}/api/v1/organizations/${orgMultiHistoryId}/subscription/history`,
      { headers: { Authorization: `Bearer ${ownerToken}` } }
    );
    assert.equal(repeatRes.status, 200);

    const afterCounts = await countSnapshot();
    assert.deepEqual(afterCounts, beforeCounts);
  });
});
