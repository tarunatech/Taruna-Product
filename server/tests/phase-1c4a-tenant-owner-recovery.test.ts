import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { Server } from 'node:http';
import { eq, and, inArray, sql } from 'drizzle-orm';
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
import { errorHandler } from '../src/common/middleware/error.middleware';
import { requireAuth } from '../src/common/middleware/auth.middleware';
import { requireOrganizationOwnerRecovery } from '../src/common/middleware/organizationOwnerRecovery.middleware';
import { StandardErrorCode } from '../src/platform/contracts/api/api.types';
import { getOrganizationSubscriptionSummary } from '../src/platform/subscriptions/subscriptionSummary.service';
import { generateAccessToken } from '../src/common/auth/tokens';
import { config } from '../src/config';
import { resolveSubscriptionEnforcementEnabled } from '../src/config/subscriptionConfig';

const FORBIDDEN_RESPONSE_KEYS = new Set([
  'diagnosticReason',
  'overrideReason',
  'backfillBatchId',
  'entitlementsSnapshot',
  'createdByUserId',
  'updatedByUserId',
  'suspensionReason',
  'cancellationReason',
]);

function assertNoForbiddenKeysDeep(obj: unknown, path = 'root'): void {
  if (!obj || typeof obj !== 'object') {
    return;
  }
  if (Array.isArray(obj)) {
    obj.forEach((item, index) => assertNoForbiddenKeysDeep(item, `${path}[${index}]`));
    return;
  }
  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    assert.equal(
      FORBIDDEN_RESPONSE_KEYS.has(key),
      false,
      `Forbidden internal key "${key}" leaked at ${path}.${key}`
    );
    assertNoForbiddenKeysDeep(value, `${path}.${key}`);
  }
}

function assertRecoveryContract(recovery: any) {
  assert.equal(typeof recovery.effectiveState, 'string');
  assert.equal(typeof recovery.canAccessWorkspace, 'boolean');
  assert.ok(recovery.blockCode === null || typeof recovery.blockCode === 'string');
  assert.equal(typeof recovery.summaryMessage, 'string');
  assert.ok(recovery.summaryMessage.length > 0);
  assert.ok(Array.isArray(recovery.nextSteps));
  assert.ok(recovery.nextSteps.length > 0);
  assert.equal(typeof recovery.requiresPlatformAdminSupport, 'boolean');
  assert.ok(recovery.reason === null || typeof recovery.reason === 'string');
}

const EXPECTED_SUBSCRIPTION_DTO_KEYS = [
  'billingCycle',
  'cancelAtPeriodEnd',
  'cancellationEffectiveAt',
  'cancellationRequestedAt',
  'currency',
  'currentPeriodEnd',
  'currentPeriodStart',
  'daysRemaining',
  'effectiveStatus',
  'planCode',
  'planName',
  'priceCents',
  'status',
  'trialEndsAt',
  'trialStartsAt',
].sort();

const REMOVED_SUBSCRIPTION_DTO_KEYS = [
  'id',
  'trialDays',
  'preSuspensionStatus',
  'endedAt',
  'suspendedAt',
];

function assertMinimizedSubscriptionDto(sub: Record<string, unknown>) {
  assert.deepEqual(Object.keys(sub).sort(), EXPECTED_SUBSCRIPTION_DTO_KEYS);
  for (const removedKey of REMOVED_SUBSCRIPTION_DTO_KEYS) {
    assert.equal(
      Object.prototype.hasOwnProperty.call(sub, removedKey),
      false,
      `Unexpected legacy DTO field "${removedKey}" still present on subscription summary`
    );
  }
}

describe('Phase 1C.4a — Tenant Owner Subscription Summary & Recovery Foundation', () => {
  let appServer: Server;
  let baseUrl = '';
  let harnessServer: Server;
  let harnessUrl = '';

  const createdUserIds: string[] = [];
  const createdOrgIds: string[] = [];
  const createdPlanIds: string[] = [];

  let ownerUserId = '';
  let ownerEmail = '';
  let ownerToken = '';

  let secondOwnerUserId = '';
  let secondOwnerToken = '';

  let adminUserId = '';
  let adminToken = '';

  let memberUserId = '';
  let memberToken = '';

  let customOwnerNameUserId = '';
  let customOwnerNameToken = '';

  let suspendedMembershipUserId = '';
  let suspendedMembershipToken = '';

  let inactiveAccountUserId = '';
  let inactiveAccountToken = '';

  let outsiderPlatformOwnerUserId = '';
  let outsiderPlatformOwnerToken = '';

  let freeTrialPlanId = '';
  let legacyPlanId = '';
  let paidPlanId = '';

  let orgLegacyId = '';
  let orgTrialActiveId = '';
  let orgPaidActiveId = '';
  let orgTrialExpiredId = '';
  let orgPersistedExpiredId = '';
  let orgPersistedCancelledId = '';
  let orgScheduledCancelId = '';
  let orgEffectiveCancelledId = '';
  let orgSubSuspendedId = '';
  let orgMissingSubId = '';
  let orgSuspendedActiveSubId = '';
  let orgSuspendedCorruptSubId = '';
  let orgCorruptActiveId = '';
  let orgOtherTenantSuspendedId = '';

  async function registerAndLogin(prefix: string) {
    const email = `p1c4a_${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}@tarunaerp.com`;
    const password = 'Password123!';

    const reg = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, firstName: 'P1C4A', lastName: prefix }),
    });
    assert.equal(reg.status, 201, `Failed registering ${prefix}`);
    const userId = ((await reg.json()) as any).data.id as string;
    createdUserIds.push(userId);

    const login = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    assert.equal(login.status, 200, `Failed logging in ${prefix}`);
    const token = ((await login.json()) as any).data.accessToken as string;

    return { userId, email, token };
  }

  async function createOrgAs(token: string, name: string): Promise<string> {
    const cleanSlugPart = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 18)
      .replace(/-+$/g, '');
    const shortRand = Math.random().toString(36).slice(2, 7);
    const shortTs = Date.now().toString(36);
    const slug = `p1c4a-${cleanSlugPart}-${shortTs}-${shortRand}`;

    const res = await fetch(`${baseUrl}/api/v1/organizations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        name,
        slug,
      }),
    });
    assert.equal(res.status, 201, `Failed creating org ${name}`);
    const orgId = ((await res.json()) as any).data.id as string;
    createdOrgIds.push(orgId);
    return orgId;
  }

  async function addMemberWithRoleSlug(
    orgId: string,
    userId: string,
    roleSlug: string,
    membershipStatus: 'ACTIVE' | 'INVITED' | 'SUSPENDED' = 'ACTIVE'
  ) {
    const [roleRow] = await db
      .select()
      .from(roles)
      .where(and(eq(roles.organizationId, orgId), eq(roles.slug, roleSlug)))
      .limit(1);
    assert.ok(roleRow, `Missing role ${roleSlug} in org ${orgId}`);

    const [membership] = await db
      .insert(organizationMemberships)
      .values({
        organizationId: orgId,
        userId,
        status: membershipStatus,
      })
      .returning();

    await db.insert(organizationMembershipRoles).values({
      membershipId: membership.id,
      roleId: roleRow.id,
    });

    return membership;
  }

  before(async () => {
    const app = createApp();
    appServer = await new Promise<Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const addr = appServer.address();
    assert.ok(addr && typeof addr === 'object');
    baseUrl = `http://127.0.0.1:${addr.port}`;

    // Small harness solely to inspect req.recoveryContext vs req.context directly
    const harness = express();
    harness.use(express.json());
    harness.get(
      '/recovery-probe/:organizationId',
      requireAuth,
      requireOrganizationOwnerRecovery('organizationId'),
      (req, res) => {
        res.status(200).json({
          success: true,
          data: {
            hasRecoveryContext: Boolean(req.recoveryContext),
            hasTenantContext: Boolean(req.context),
            recoveryContext: req.recoveryContext,
          },
        });
      }
    );
    harness.use(errorHandler);
    harnessServer = await new Promise<Server>((resolve) => {
      const s = harness.listen(0, '127.0.0.1', () => resolve(s));
    });
    const hAddr = harnessServer.address();
    assert.ok(hAddr && typeof hAddr === 'object');
    harnessUrl = `http://127.0.0.1:${hAddr.port}`;

    const owner = await registerAndLogin('owner');
    ownerUserId = owner.userId;
    ownerEmail = owner.email;
    ownerToken = owner.token;

    const secondOwner = await registerAndLogin('second_owner');
    secondOwnerUserId = secondOwner.userId;
    secondOwnerToken = secondOwner.token;

    const admin = await registerAndLogin('admin');
    adminUserId = admin.userId;
    adminToken = admin.token;

    const member = await registerAndLogin('member');
    memberUserId = member.userId;
    memberToken = member.token;

    const customOwnerName = await registerAndLogin('custom_owner_name');
    customOwnerNameUserId = customOwnerName.userId;
    customOwnerNameToken = customOwnerName.token;

    const suspMember = await registerAndLogin('suspended_membership');
    suspendedMembershipUserId = suspMember.userId;
    suspendedMembershipToken = suspMember.token;

    const inactiveAcc = await registerAndLogin('inactive_account');
    inactiveAccountUserId = inactiveAcc.userId;
    inactiveAccountToken = inactiveAcc.token;

    const platOwner = await registerAndLogin('platform_owner');
    outsiderPlatformOwnerUserId = platOwner.userId;
    await db
      .update(users)
      .set({ platformRole: 'PLATFORM_OWNER' })
      .where(eq(users.id, outsiderPlatformOwnerUserId));
    outsiderPlatformOwnerToken = generateAccessToken({
      id: outsiderPlatformOwnerUserId,
      email: platOwner.email,
      platformRole: 'PLATFORM_OWNER',
    });

    const [trialPlan] = await db
      .select()
      .from(subscriptionPlans)
      .where(eq(subscriptionPlans.code, 'FREE_TRIAL'))
      .limit(1);
    assert.ok(trialPlan, 'FREE_TRIAL plan must exist');
    freeTrialPlanId = trialPlan.id;

    const [legacyPlan] = await db
      .select()
      .from(subscriptionPlans)
      .where(eq(subscriptionPlans.code, 'LEGACY_ACTIVE'))
      .limit(1);
    assert.ok(legacyPlan, 'LEGACY_ACTIVE plan must exist');
    legacyPlanId = legacyPlan.id;

    // Synthetic paid plan for state 3 tests (cleaned up in after())
    const paidSnapshot = [
      { productKey: 'ERP' as const, moduleKey: 'sales' as const },
      { productKey: 'ERP' as const, moduleKey: 'crm' as const },
      { productKey: 'ERP' as const, moduleKey: 'purchase' as const },
      { productKey: 'ERP' as const, moduleKey: 'inventory' as const },
      { productKey: 'ERP' as const, moduleKey: 'hr' as const },
    ];
    const [paidPlan] = await db
      .insert(subscriptionPlans)
      .values({
        code: `P1C4A_PRO_${Date.now()}`,
        name: 'Phase 1C.4a Test Pro',
        description: 'Synthetic paid plan for Phase 1C.4a test',
        currency: 'USD',
        priceMonthlyCents: 4900,
        priceYearlyCents: 49000,
        trialDays: 0,
        defaultEntitlements: paidSnapshot,
        limits: {},
        isActive: true,
        isDefaultTrial: false,
        isPublic: false,
      })
      .returning();
    paidPlanId = paidPlan.id;
    createdPlanIds.push(paidPlanId);

    // 1. Active trial org + assign admin, member, custom-slug "Owner" role, suspended Owner membership
    orgTrialActiveId = await createOrgAs(ownerToken, 'Active Trial');
    await addMemberWithRoleSlug(orgTrialActiveId, adminUserId, 'admin', 'ACTIVE');
    await addMemberWithRoleSlug(orgTrialActiveId, memberUserId, 'member', 'ACTIVE');
    await addMemberWithRoleSlug(orgTrialActiveId, suspendedMembershipUserId, 'owner', 'SUSPENDED');

    const [customOwnerRole] = await db
      .insert(roles)
      .values({
        organizationId: orgTrialActiveId,
        name: 'Owner',
        slug: 'custom-owner-fake',
        description: 'Spoofed display name only',
        isSystem: false,
      })
      .returning();
    const [customMembership] = await db
      .insert(organizationMemberships)
      .values({
        organizationId: orgTrialActiveId,
        userId: customOwnerNameUserId,
        status: 'ACTIVE',
      })
      .returning();
    await db.insert(organizationMembershipRoles).values({
      membershipId: customMembership.id,
      roleId: customOwnerRole.id,
    });

    // Assign Owner role on orgTrialActiveId for inactiveAccountUser BEFORE suspending that user account
    await addMemberWithRoleSlug(orgTrialActiveId, inactiveAccountUserId, 'owner', 'ACTIVE');
    await db
      .update(users)
      .set({ status: 'SUSPENDED' })
      .where(eq(users.id, inactiveAccountUserId));

    // 2. LEGACY_ACTIVE org
    orgLegacyId = await createOrgAs(ownerToken, 'Legacy Active');
    await db
      .update(organizationSubscriptions)
      .set({
        planId: legacyPlanId,
        planCodeSnapshot: legacyPlan.code,
        planNameSnapshot: legacyPlan.name,
        billingCycle: 'LEGACY',
        currencySnapshot: legacyPlan.currency,
        priceCentsSnapshot: 0,
        trialDaysSnapshot: 0,
        entitlementsSnapshot: paidSnapshot,
        status: 'ACTIVE',
        trialStartsAt: null,
        trialEndsAt: null,
        currentPeriodStart: null,
        currentPeriodEnd: null,
        backfillBatchId: 'p1c4a_test_batch',
      })
      .where(eq(organizationSubscriptions.organizationId, orgLegacyId));
    await db
      .update(organizationEntitlements)
      .set({
        source: 'PLAN',
        backfillBatchId: 'p1c4a_test_batch',
      })
      .where(eq(organizationEntitlements.organizationId, orgLegacyId));

    // 3. Active paid plan org + MANUAL_OVERRIDE + ADDON entitlement rows
    orgPaidActiveId = await createOrgAs(ownerToken, 'Paid Active');
    const now = new Date();
    const periodStart = new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000);
    const periodEnd = new Date(now.getTime() + 25 * 24 * 60 * 60 * 1000);
    await db
      .update(organizationSubscriptions)
      .set({
        planId: paidPlanId,
        planCodeSnapshot: paidPlan.code,
        planNameSnapshot: paidPlan.name,
        billingCycle: 'MONTHLY',
        currencySnapshot: 'USD',
        priceCentsSnapshot: 4900,
        trialDaysSnapshot: 0,
        entitlementsSnapshot: paidSnapshot,
        status: 'ACTIVE',
        trialStartsAt: null,
        trialEndsAt: null,
        currentPeriodStart: periodStart,
        currentPeriodEnd: periodEnd,
      })
      .where(eq(organizationSubscriptions.organizationId, orgPaidActiveId));
    await db
      .update(organizationEntitlements)
      .set({ source: 'PLAN' })
      .where(eq(organizationEntitlements.organizationId, orgPaidActiveId));
    await db
      .update(organizationEntitlements)
      .set({
        isEnabled: true,
        source: 'ADDON',
        overrideReason: 'Secret internal addon note',
        updatedByUserId: ownerUserId,
      })
      .where(
        and(
          eq(organizationEntitlements.organizationId, orgPaidActiveId),
          eq(organizationEntitlements.moduleKey, 'ecommerce')
        )
      );
    await db
      .update(organizationEntitlements)
      .set({
        isEnabled: false,
        source: 'MANUAL_OVERRIDE',
        overrideReason: 'Secret internal override note',
        updatedByUserId: ownerUserId,
      })
      .where(
        and(
          eq(organizationEntitlements.organizationId, orgPaidActiveId),
          eq(organizationEntitlements.moduleKey, 'hr')
        )
      );

    // 4. Expired trial (status=TRIALING, trialEndsAt <= now)
    orgTrialExpiredId = await createOrgAs(ownerToken, 'Trial Expired Window');
    await db
      .update(organizationSubscriptions)
      .set({
        trialStartsAt: new Date(now.getTime() - 20 * 24 * 60 * 60 * 1000),
        trialEndsAt: new Date(now.getTime() - 1 * 60 * 60 * 1000),
        currentPeriodStart: new Date(now.getTime() - 20 * 24 * 60 * 60 * 1000),
        currentPeriodEnd: new Date(now.getTime() - 1 * 60 * 60 * 1000),
      })
      .where(eq(organizationSubscriptions.organizationId, orgTrialExpiredId));

    // 5. Persisted EXPIRED
    orgPersistedExpiredId = await createOrgAs(ownerToken, 'Persisted Expired');
    await db
      .update(organizationSubscriptions)
      .set({
        status: 'EXPIRED',
        endedAt: new Date(now.getTime() - 24 * 60 * 60 * 1000),
      })
      .where(eq(organizationSubscriptions.organizationId, orgPersistedExpiredId));

    // 6. Persisted CANCELLED
    orgPersistedCancelledId = await createOrgAs(ownerToken, 'Persisted Cancelled');
    await db
      .update(organizationSubscriptions)
      .set({
        status: 'CANCELLED',
        cancellationRequestedAt: new Date(now.getTime() - 48 * 60 * 60 * 1000),
        cancellationEffectiveAt: new Date(now.getTime() - 24 * 60 * 60 * 1000),
        endedAt: new Date(now.getTime() - 24 * 60 * 60 * 1000),
        cancellationReason: 'Internal billing cancellation note',
      })
      .where(eq(organizationSubscriptions.organizationId, orgPersistedCancelledId));

    // 7. Scheduled cancellation (still within window)
    orgScheduledCancelId = await createOrgAs(ownerToken, 'Scheduled Cancel Future');
    await db
      .update(organizationSubscriptions)
      .set({
        cancelAtPeriodEnd: true,
        cancellationRequestedAt: new Date(now.getTime() - 60 * 60 * 1000),
        cancellationEffectiveAt: new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000),
        trialEndsAt: new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000),
        currentPeriodEnd: new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000),
      })
      .where(eq(organizationSubscriptions.organizationId, orgScheduledCancelId));

    // 8. Effective cancelled via cancellationEffectiveAt <= now while persisted status is TRIALING
    orgEffectiveCancelledId = await createOrgAs(ownerToken, 'Effective Cancelled Window');
    await db
      .update(organizationSubscriptions)
      .set({
        cancelAtPeriodEnd: true,
        cancellationRequestedAt: new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000),
        cancellationEffectiveAt: new Date(now.getTime() - 1 * 60 * 60 * 1000),
        trialEndsAt: new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000),
        currentPeriodEnd: new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000),
      })
      .where(eq(organizationSubscriptions.organizationId, orgEffectiveCancelledId));

    // 9. Persisted SUSPENDED subscription on ACTIVE org
    orgSubSuspendedId = await createOrgAs(ownerToken, 'Sub Suspended');
    await db
      .update(organizationSubscriptions)
      .set({
        status: 'SUSPENDED',
        preSuspensionStatus: 'TRIALING',
        suspendedAt: now,
        suspensionReason: 'Internal compliance hold reason',
      })
      .where(eq(organizationSubscriptions.organizationId, orgSubSuspendedId));

    // 10. Missing subscription (0 rows)
    orgMissingSubId = await createOrgAs(ownerToken, 'Missing Subscription');
    await db
      .delete(organizationEntitlements)
      .where(eq(organizationEntitlements.organizationId, orgMissingSubId));
    await db
      .delete(organizationSubscriptions)
      .where(eq(organizationSubscriptions.organizationId, orgMissingSubId));

    // 11a. SUSPENDED organization WITH valid TRIALING subscription
    orgSuspendedActiveSubId = await createOrgAs(ownerToken, 'Suspended Org Valid Sub');
    await db
      .update(organizations)
      .set({ status: 'SUSPENDED' })
      .where(eq(organizations.id, orgSuspendedActiveSubId));
    // Also add admin + member + custom-owner-fake to this suspended org to verify discovery filtering
    await addMemberWithRoleSlug(orgSuspendedActiveSubId, adminUserId, 'admin', 'ACTIVE');
    await addMemberWithRoleSlug(orgSuspendedActiveSubId, memberUserId, 'member', 'ACTIVE');
    await addMemberWithRoleSlug(
      orgSuspendedActiveSubId,
      suspendedMembershipUserId,
      'owner',
      'SUSPENDED'
    );

    // 11b. SUSPENDED organization WITH corrupted subscription (missing entitlement row)
    orgSuspendedCorruptSubId = await createOrgAs(ownerToken, 'Suspended Org Corrupt Sub');
    await db
      .update(organizations)
      .set({ status: 'SUSPENDED' })
      .where(eq(organizations.id, orgSuspendedCorruptSubId));
    await db
      .delete(organizationEntitlements)
      .where(
        and(
          eq(organizationEntitlements.organizationId, orgSuspendedCorruptSubId),
          eq(organizationEntitlements.moduleKey, 'website')
        )
      );

    // 12. ACTIVE org with corrupted subscription (missing entitlement row)
    orgCorruptActiveId = await createOrgAs(ownerToken, 'Active Corrupt Sub');
    await db
      .delete(organizationEntitlements)
      .where(
        and(
          eq(organizationEntitlements.organizationId, orgCorruptActiveId),
          eq(organizationEntitlements.moduleKey, 'website')
        )
      );

    // 13. Another owner's suspended org with ACTIVE subscription (where primary owner holds ADMIN, not OWNER)
    orgOtherTenantSuspendedId = await createOrgAs(secondOwnerToken, 'Second Owner Suspended');
    await addMemberWithRoleSlug(orgOtherTenantSuspendedId, ownerUserId, 'admin', 'ACTIVE');
    await db
      .update(organizationSubscriptions)
      .set({
        planId: legacyPlanId,
        planCodeSnapshot: legacyPlan.code,
        planNameSnapshot: legacyPlan.name,
        billingCycle: 'LEGACY',
        currencySnapshot: legacyPlan.currency,
        priceCentsSnapshot: 0,
        trialDaysSnapshot: 0,
        entitlementsSnapshot: paidSnapshot,
        status: 'ACTIVE',
        trialStartsAt: null,
        trialEndsAt: null,
        currentPeriodStart: null,
        currentPeriodEnd: null,
      })
      .where(eq(organizationSubscriptions.organizationId, orgOtherTenantSuspendedId));
    await db
      .update(organizationEntitlements)
      .set({ source: 'PLAN' })
      .where(eq(organizationEntitlements.organizationId, orgOtherTenantSuspendedId));
    await db
      .update(organizations)
      .set({ status: 'SUSPENDED' })
      .where(eq(organizations.id, orgOtherTenantSuspendedId));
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
    if (harnessServer) {
      await new Promise<void>((resolve) => harnessServer.close(() => resolve()));
    }
  });

  describe('1. Authorization & Context Isolation', () => {
    it('Rejects unauthenticated, inactive user, and invalid UUID requests cleanly', async () => {
      const unauth = await fetch(
        `${baseUrl}/api/v1/organizations/${orgTrialActiveId}/subscription`
      );
      assert.equal(unauth.status, 401);

      const inactiveRes = await fetch(
        `${baseUrl}/api/v1/organizations/${orgTrialActiveId}/subscription`,
        {
          headers: { Authorization: `Bearer ${inactiveAccountToken}` },
        }
      );
      assert.equal(inactiveRes.status, 401);

      const badUuid = await fetch(
        `${baseUrl}/api/v1/organizations/not-a-valid-uuid/subscription`,
        {
          headers: { Authorization: `Bearer ${ownerToken}` },
        }
      );
      assert.equal(badUuid.status, 400);
    });

    it('Rejects Admin, Member, custom-named "Owner" role, suspended Owner membership, non-member, Platform Owner outsider, and unknown UUID with 403', async () => {
      const deniedTokens = [
        { label: 'Admin', token: adminToken, orgId: orgTrialActiveId },
        { label: 'Member', token: memberToken, orgId: orgTrialActiveId },
        {
          label: 'Custom role named Owner with non-owner slug',
          token: customOwnerNameToken,
          orgId: orgTrialActiveId,
        },
        {
          label: 'Suspended Owner membership',
          token: suspendedMembershipToken,
          orgId: orgTrialActiveId,
        },
        {
          label: 'Second Owner outsider',
          token: secondOwnerToken,
          orgId: orgTrialActiveId,
        },
        {
          label: 'Platform Owner without org Owner role',
          token: outsiderPlatformOwnerToken,
          orgId: orgTrialActiveId,
        },
        {
          label: 'Primary Owner who only holds Admin on target org',
          token: ownerToken,
          orgId: orgOtherTenantSuspendedId,
        },
        {
          label: 'Valid non-existent UUID',
          token: ownerToken,
          orgId: '00000000-0000-4000-8000-000000000099',
        },
      ];

      for (const testCase of deniedTokens) {
        const res = await fetch(
          `${baseUrl}/api/v1/organizations/${testCase.orgId}/subscription`,
          {
            headers: { Authorization: `Bearer ${testCase.token}` },
          }
        );
        assert.equal(res.status, 403, `Expected 403 for ${testCase.label}, got ${res.status}`);
      }
    });

    it('Attaches req.recoveryContext without setting req.context, and preserves strict requireOrganization blocking on suspended orgs', async () => {
      const probeRes = await fetch(`${harnessUrl}/recovery-probe/${orgSuspendedActiveSubId}`, {
        headers: { Authorization: `Bearer ${ownerToken}` },
      });
      assert.equal(probeRes.status, 200);
      const probeBody = (await probeRes.json()) as any;
      assert.equal(probeBody.data.hasRecoveryContext, true);
      assert.equal(probeBody.data.hasTenantContext, false);
      assert.equal(probeBody.data.recoveryContext.organizationId, orgSuspendedActiveSubId);
      assert.equal(probeBody.data.recoveryContext.organizationStatus, 'SUSPENDED');
      assert.equal(probeBody.data.recoveryContext.isOwner, true);

      // requireOrganization must still strictly block suspended organizations
      const currentRes = await fetch(`${baseUrl}/api/v1/organizations/current`, {
        headers: {
          Authorization: `Bearer ${ownerToken}`,
          'X-Organization-ID': orgSuspendedActiveSubId,
        },
      });
      assert.equal(currentRes.status, 403);
    });
  });

  describe('2. Subscription Summary States, Entitlements & Integrity Errors', () => {
    it('Returns sanitized summary and 7 entitlements for LEGACY_ACTIVE, FREE_TRIAL, and paid MONTHLY plan', async () => {
      // LEGACY_ACTIVE
      const legRes = await fetch(`${baseUrl}/api/v1/organizations/${orgLegacyId}/subscription`, {
        headers: { Authorization: `Bearer ${ownerToken}` },
      });
      assert.equal(legRes.status, 200);
      const legData = ((await legRes.json()) as any).data;
      assertNoForbiddenKeysDeep(legData);
      assert.equal(legData.effectiveStatus, 'ACTIVE');
      assert.equal(legData.enforcementEnabled, config.subscription.enforcementEnabled);
      assert.equal(legData.enforcementEnabled, false);
      assertRecoveryContract(legData.recovery);
      assertMinimizedSubscriptionDto(legData.subscription);
      assert.equal(legData.recovery.effectiveState, 'ACTIVE');
      assert.equal(legData.subscription.planCode, 'LEGACY_ACTIVE');
      assert.equal(legData.subscription.billingCycle, 'LEGACY');
      assert.equal(legData.subscription.daysRemaining, null);
      assert.equal(legData.recovery.canAccessWorkspace, true);
      assert.equal(legData.recovery.blockCode, null);
      assert.equal(legData.recovery.isLegacyActive, true);
      assert.equal(legData.recovery.isTrialing, false);
      assert.equal(legData.entitlements.length, SUPPORTED_ENTITLEMENT_CATALOG.length);

      // FREE_TRIAL
      const trialRes = await fetch(
        `${baseUrl}/api/v1/organizations/${orgTrialActiveId}/subscription`,
        {
          headers: { Authorization: `Bearer ${ownerToken}` },
        }
      );
      assert.equal(trialRes.status, 200);
      const trialData = ((await trialRes.json()) as any).data;
      assertNoForbiddenKeysDeep(trialData);
      assert.equal(trialData.effectiveStatus, 'TRIALING');
      assert.equal(trialData.enforcementEnabled, config.subscription.enforcementEnabled);
      assertRecoveryContract(trialData.recovery);
      assertMinimizedSubscriptionDto(trialData.subscription);
      assert.equal(trialData.recovery.effectiveState, 'TRIALING');
      assert.equal(trialData.subscription.planCode, 'FREE_TRIAL');
      assert.equal(trialData.subscription.billingCycle, 'TRIAL');
      assert.equal(trialData.recovery.canAccessWorkspace, true);
      assert.equal(trialData.recovery.isTrialing, true);
      assert.ok(trialData.subscription.daysRemaining >= 1);
      assert.equal(trialData.entitlements.length, 7);

      // Paid MONTHLY with ADDON & MANUAL_OVERRIDE (sanitized)
      const paidRes = await fetch(
        `${baseUrl}/api/v1/organizations/${orgPaidActiveId}/subscription`,
        {
          headers: { Authorization: `Bearer ${ownerToken}` },
        }
      );
      assert.equal(paidRes.status, 200);
      const paidData = ((await paidRes.json()) as any).data;
      assertNoForbiddenKeysDeep(paidData);
      assert.equal(paidData.effectiveStatus, 'ACTIVE');
      assert.equal(paidData.subscription.billingCycle, 'MONTHLY');
      assert.equal(paidData.subscription.priceCents, 4900);
      assert.equal(paidData.recovery.canAccessWorkspace, true);
      assert.equal(paidData.recovery.isLegacyActive, false);
      assert.equal(paidData.entitlements.length, 7);
      const ecommerceEnt = paidData.entitlements.find((e: any) => e.moduleKey === 'ecommerce');
      const hrEnt = paidData.entitlements.find((e: any) => e.moduleKey === 'hr');
      assert.deepEqual(ecommerceEnt, {
        productKey: 'E-COMMERCE',
        moduleKey: 'ecommerce',
        isEnabled: true,
        source: 'ADDON',
      });
      assert.deepEqual(hrEnt, {
        productKey: 'ERP',
        moduleKey: 'hr',
        isEnabled: false,
        source: 'MANUAL_OVERRIDE',
      });
    });

    it('Correctly summarizes EXPIRED, CANCELLED, scheduled cancellation, effective cancelled, SUSPENDED subscription, and MISSING subscription', async () => {
      const expectations = [
        {
          orgId: orgTrialExpiredId,
          effectiveStatus: 'EXPIRED',
          recoveryEffectiveState: 'EXPIRED',
          canAccessWorkspace: false,
          blockCode: StandardErrorCode.SUBSCRIPTION_EXPIRED,
          isScheduledForCancellation: false,
          requiresSupport: false,
          expectSubNull: false,
        },
        {
          orgId: orgPersistedExpiredId,
          effectiveStatus: 'EXPIRED',
          recoveryEffectiveState: 'EXPIRED',
          canAccessWorkspace: false,
          blockCode: StandardErrorCode.SUBSCRIPTION_EXPIRED,
          isScheduledForCancellation: false,
          requiresSupport: false,
          expectSubNull: false,
        },
        {
          orgId: orgPersistedCancelledId,
          effectiveStatus: 'CANCELLED',
          recoveryEffectiveState: 'CANCELLED',
          canAccessWorkspace: false,
          blockCode: StandardErrorCode.SUBSCRIPTION_CANCELLED,
          isScheduledForCancellation: false,
          requiresSupport: false,
          expectSubNull: false,
        },
        {
          orgId: orgScheduledCancelId,
          effectiveStatus: 'TRIALING',
          recoveryEffectiveState: 'TRIALING',
          canAccessWorkspace: true,
          blockCode: null,
          isScheduledForCancellation: true,
          requiresSupport: false,
          expectSubNull: false,
        },
        {
          orgId: orgEffectiveCancelledId,
          effectiveStatus: 'CANCELLED',
          recoveryEffectiveState: 'CANCELLED',
          canAccessWorkspace: false,
          blockCode: StandardErrorCode.SUBSCRIPTION_CANCELLED,
          isScheduledForCancellation: false,
          requiresSupport: false,
          expectSubNull: false,
        },
        {
          orgId: orgSubSuspendedId,
          effectiveStatus: 'SUSPENDED',
          recoveryEffectiveState: 'SUBSCRIPTION_SUSPENDED',
          canAccessWorkspace: false,
          blockCode: StandardErrorCode.SUBSCRIPTION_SUSPENDED,
          isScheduledForCancellation: false,
          requiresSupport: true,
          expectSubNull: false,
        },
        {
          orgId: orgMissingSubId,
          effectiveStatus: 'MISSING',
          recoveryEffectiveState: 'MISSING',
          canAccessWorkspace: false,
          blockCode: StandardErrorCode.SUBSCRIPTION_REQUIRED,
          isScheduledForCancellation: false,
          requiresSupport: true,
          expectSubNull: true,
        },
      ];

      for (const exp of expectations) {
        const res = await fetch(`${baseUrl}/api/v1/organizations/${exp.orgId}/subscription`, {
          headers: { Authorization: `Bearer ${ownerToken}` },
        });
        assert.equal(res.status, 200, `Unexpected status for ${exp.orgId}`);
        const data = ((await res.json()) as any).data;
        assertNoForbiddenKeysDeep(data);
        assert.equal(data.enforcementEnabled, config.subscription.enforcementEnabled);
        assert.equal(data.effectiveStatus, exp.effectiveStatus);
        assertRecoveryContract(data.recovery);
        assert.equal(data.recovery.effectiveState, exp.recoveryEffectiveState);
        assert.equal(data.recovery.canAccessWorkspace, exp.canAccessWorkspace);
        assert.equal(data.recovery.blockCode, exp.blockCode);
        assert.equal(
          data.recovery.isScheduledForCancellation,
          exp.isScheduledForCancellation
        );
        assert.equal(data.recovery.requiresPlatformAdminSupport, exp.requiresSupport);
        if (exp.expectSubNull) {
          assert.equal(data.subscription, null);
          assert.deepEqual(
            data.entitlements,
            SUPPORTED_ENTITLEMENT_CATALOG.map((pair) => ({
              productKey: pair.productKey,
              moduleKey: pair.moduleKey,
              isEnabled: false,
              source: null,
            }))
          );
        } else {
          assert.ok(data.subscription);
          assert.equal(data.entitlements.length, 7);
        }
      }

      // Deterministic boundary + enforcementEnabled reflection check
      const activeSummary = await getOrganizationSubscriptionSummary(orgTrialActiveId, {
        now: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
        isEnforcementEnabled: () => true,
      });
      assert.equal(activeSummary.enforcementEnabled, true);
      assert.equal(activeSummary.effectiveStatus, 'EXPIRED');
      assert.equal(activeSummary.recovery.effectiveState, 'EXPIRED');
      assert.equal(activeSummary.recovery.blockCode, StandardErrorCode.SUBSCRIPTION_EXPIRED);
      assert.equal(activeSummary.recovery.canAccessWorkspace, false);
    });

    it('Validates and returns persisted subscription + 7 entitlements even when organization is SUSPENDED, and surfaces 500 SUBSCRIPTION_INTEGRITY_ERROR without leaking raw diagnostics', async () => {
      // Suspended org with intact subscription
      const suspValidRes = await fetch(
        `${baseUrl}/api/v1/organizations/${orgSuspendedActiveSubId}/subscription`,
        {
          headers: { Authorization: `Bearer ${ownerToken}` },
        }
      );
      assert.equal(suspValidRes.status, 200);
      const suspValidData = ((await suspValidRes.json()) as any).data;
      assertNoForbiddenKeysDeep(suspValidData);
      assert.equal(suspValidData.organization.status, 'SUSPENDED');
      assert.equal(suspValidData.enforcementEnabled, config.subscription.enforcementEnabled);
      assert.equal(suspValidData.effectiveStatus, 'SUSPENDED');
      assert.equal(suspValidData.subscription.status, 'TRIALING');
      assert.equal(suspValidData.subscription.effectiveStatus, 'TRIALING');
      assert.equal(suspValidData.entitlements.length, 7);
      assertRecoveryContract(suspValidData.recovery);
      assert.equal(suspValidData.recovery.effectiveState, 'ORGANIZATION_SUSPENDED');
      assert.equal(suspValidData.recovery.canAccessWorkspace, false);
      assert.equal(suspValidData.recovery.blockCode, StandardErrorCode.ORGANIZATION_SUSPENDED);
      assert.equal(suspValidData.recovery.requiresPlatformAdminSupport, true);

      // Suspended org with otherwise ACTIVE subscription must still prioritize ORGANIZATION_SUSPENDED
      const suspActiveRes = await fetch(
        `${baseUrl}/api/v1/organizations/${orgOtherTenantSuspendedId}/subscription`,
        {
          headers: { Authorization: `Bearer ${secondOwnerToken}` },
        }
      );
      assert.equal(suspActiveRes.status, 200);
      const suspActiveData = ((await suspActiveRes.json()) as any).data;
      assertNoForbiddenKeysDeep(suspActiveData);
      assert.equal(suspActiveData.organization.status, 'SUSPENDED');
      assert.equal(suspActiveData.effectiveStatus, 'SUSPENDED');
      assert.equal(suspActiveData.subscription.status, 'ACTIVE');
      assert.equal(suspActiveData.subscription.effectiveStatus, 'ACTIVE');
      assert.equal(suspActiveData.entitlements.length, 7);
      assertRecoveryContract(suspActiveData.recovery);
      assert.equal(suspActiveData.recovery.effectiveState, 'ORGANIZATION_SUSPENDED');
      assert.equal(suspActiveData.recovery.canAccessWorkspace, false);
      assert.equal(suspActiveData.recovery.blockCode, StandardErrorCode.ORGANIZATION_SUSPENDED);
      assert.equal(suspActiveData.recovery.requiresPlatformAdminSupport, true);

      // Corrupted active org AND corrupted suspended org must both fail closed with 500 SUBSCRIPTION_INTEGRITY_ERROR
      for (const corruptOrgId of [orgCorruptActiveId, orgSuspendedCorruptSubId]) {
        const corruptRes = await fetch(
          `${baseUrl}/api/v1/organizations/${corruptOrgId}/subscription`,
          {
            headers: { Authorization: `Bearer ${ownerToken}` },
          }
        );
        assert.equal(corruptRes.status, 500);
        const errBody = (await corruptRes.json()) as any;
        assert.equal(errBody.error.code, StandardErrorCode.SUBSCRIPTION_INTEGRITY_ERROR);
        assert.equal(
          errBody.error.message,
          'Organization subscription state failed integrity verification.'
        );
        assert.equal(JSON.stringify(errBody).includes('Integrity error:'), false);
        assertNoForbiddenKeysDeep(errBody);
      }
    });
  });

  describe('3. Suspended Organization Discovery & Read-Only Guarantees', () => {
    it('Default GET /api/v1/organizations excludes suspended orgs, while ?includeSuspended=true returns active orgs plus owned suspended orgs only', async () => {
      const defaultRes = await fetch(`${baseUrl}/api/v1/organizations`, {
        headers: { Authorization: `Bearer ${ownerToken}` },
      });
      assert.equal(defaultRes.status, 200);
      const defaultList = ((await defaultRes.json()) as any).data as any[];
      assert.equal(defaultList.some((o) => o.status === 'SUSPENDED'), false);
      assert.ok(defaultList.some((o) => o.id === orgTrialActiveId));

      const recoveryRes = await fetch(`${baseUrl}/api/v1/organizations?includeSuspended=true`, {
        headers: { Authorization: `Bearer ${ownerToken}` },
      });
      assert.equal(recoveryRes.status, 200);
      const recoveryList = ((await recoveryRes.json()) as any).data as any[];

      // Owner's suspended org IS returned with minimal safe shape { id, name, slug, status }
      const ownSuspended = recoveryList.find((o) => o.id === orgSuspendedActiveSubId);
      assert.ok(ownSuspended, 'Expected owned suspended organization to be discoverable');
      assert.deepEqual(Object.keys(ownSuspended).sort(), ['id', 'name', 'slug', 'status']);
      assert.equal(ownSuspended.status, 'SUSPENDED');

      // Other tenant's suspended org where user is ADMIN must NOT appear
      assert.equal(
        recoveryList.some((o) => o.id === orgOtherTenantSuspendedId),
        false
      );

      // Admin, Member, custom-named "Owner" role, and suspended Owner membership do NOT see suspended orgs
      for (const tok of [adminToken, memberToken, customOwnerNameToken, suspendedMembershipToken]) {
        const res = await fetch(`${baseUrl}/api/v1/organizations?includeSuspended=true`, {
          headers: { Authorization: `Bearer ${tok}` },
        });
        assert.equal(res.status, 200);
        const list = ((await res.json()) as any).data as any[];
        assert.equal(list.some((o) => o.id === orgSuspendedActiveSubId), false);
      }
    });

    it('Summary and discovery endpoints perform zero mutations and zero audit log inserts', async () => {
      const targetOrgs = [orgTrialActiveId, orgSuspendedActiveSubId, orgMissingSubId];
      const countRows = async () => {
        const [auditRes, globalAuditRes, subRes, entRes] = await Promise.all([
          db
            .select({ count: sql<number>`count(*)::int` })
            .from(platformAuditLogs)
            .where(inArray(platformAuditLogs.organizationId, targetOrgs)),
          db
            .select({ count: sql<number>`count(*)::int` })
            .from(platformGlobalAuditLogs)
            .where(inArray(platformGlobalAuditLogs.targetOrganizationId, targetOrgs)),
          db
            .select({ count: sql<number>`count(*)::int` })
            .from(organizationSubscriptions)
            .where(inArray(organizationSubscriptions.organizationId, targetOrgs)),
          db
            .select({ count: sql<number>`count(*)::int` })
            .from(organizationEntitlements)
            .where(inArray(organizationEntitlements.organizationId, targetOrgs)),
        ]);
        return {
          audit: auditRes[0]?.count ?? 0,
          globalAudit: globalAuditRes[0]?.count ?? 0,
          subs: subRes[0]?.count ?? 0,
          ents: entRes[0]?.count ?? 0,
        };
      };

      const beforeCounts = await countRows();
      await fetch(`${baseUrl}/api/v1/organizations?includeSuspended=true`, {
        headers: { Authorization: `Bearer ${ownerToken}` },
      });
      await fetch(`${baseUrl}/api/v1/organizations/${orgTrialActiveId}/subscription`, {
        headers: { Authorization: `Bearer ${ownerToken}` },
      });
      await fetch(`${baseUrl}/api/v1/organizations/${orgSuspendedActiveSubId}/subscription`, {
        headers: { Authorization: `Bearer ${ownerToken}` },
      });
      await fetch(`${baseUrl}/api/v1/organizations/${orgMissingSubId}/subscription`, {
        headers: { Authorization: `Bearer ${ownerToken}` },
      });
      const afterCounts = await countRows();

      assert.deepEqual(afterCounts, beforeCounts);
    });
  });

  describe('4. Shared Enforcement Runtime Source of Truth', () => {
    it('Keeps middleware and summary aligned in non-production, preserves injected resolvers, and rejects silent production env mutations', async () => {
      assert.equal(config.subscription.enforcementEnabled, false);
      assert.equal(resolveSubscriptionEnforcementEnabled(), false);

      // Injected test resolver remains deterministic
      assert.equal(
        resolveSubscriptionEnforcementEnabled({ isEnforcementEnabled: () => true }),
        true
      );
      assert.equal(
        resolveSubscriptionEnforcementEnabled({ isEnforcementEnabled: () => false }),
        false
      );

      const injectedTrueSummary = await getOrganizationSubscriptionSummary(orgTrialActiveId, {
        isEnforcementEnabled: () => true,
      });
      const injectedFalseSummary = await getOrganizationSubscriptionSummary(orgTrialActiveId, {
        isEnforcementEnabled: () => false,
      });
      assert.equal(injectedTrueSummary.enforcementEnabled, true);
      assert.equal(injectedFalseSummary.enforcementEnabled, false);

      const prevEnv = process.env.SUBSCRIPTION_ENFORCEMENT_ENABLED;
      process.env.SUBSCRIPTION_ENFORCEMENT_ENABLED = 'true';
      try {
        // 1. Production mode ignores in-process env mutation (authoritative startup config wins)
        assert.equal(
          resolveSubscriptionEnforcementEnabled({
            isProduction: true,
            startupEnforcementEnabled: false,
          }),
          false
        );
        const prodSummary = await getOrganizationSubscriptionSummary(orgTrialActiveId, {
          isProduction: true,
          startupEnforcementEnabled: false,
        });
        assert.equal(prodSummary.enforcementEnabled, false);

        // 2. Non-production runtime agrees across BOTH summary endpoint and middleware
        assert.equal(resolveSubscriptionEnforcementEnabled(), true);
        const summaryRes = await fetch(
          `${baseUrl}/api/v1/organizations/${orgTrialExpiredId}/subscription`,
          {
            headers: { Authorization: `Bearer ${ownerToken}` },
          }
        );
        assert.equal(summaryRes.status, 200);
        const summaryData = ((await summaryRes.json()) as any).data;
        assert.equal(summaryData.enforcementEnabled, true);
        assertMinimizedSubscriptionDto(summaryData.subscription);

        const middlewareRes = await fetch(`${baseUrl}/api/v1/sales/orders`, {
          headers: {
            Authorization: `Bearer ${ownerToken}`,
            'X-Organization-ID': orgTrialExpiredId,
          },
        });
        assert.equal(middlewareRes.status, 403);
        const middlewareBody = (await middlewareRes.json()) as any;
        assert.equal(middlewareBody.error.code, StandardErrorCode.SUBSCRIPTION_EXPIRED);
      } finally {
        if (prevEnv === undefined) {
          delete process.env.SUBSCRIPTION_ENFORCEMENT_ENABLED;
        } else {
          process.env.SUBSCRIPTION_ENFORCEMENT_ENABLED = prevEnv;
        }
      }

      assert.equal(resolveSubscriptionEnforcementEnabled(), false);
    });
  });
});
