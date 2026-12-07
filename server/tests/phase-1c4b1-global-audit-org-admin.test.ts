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
  organizationSubscriptions,
  organizationEntitlements,
  platformAuditLogs,
  platformGlobalAuditLogs,
  SUPPORTED_ENTITLEMENT_CATALOG,
} from '../src/database/schema';
import { generateAccessToken } from '../src/common/auth/tokens';
import { StandardErrorCode } from '../src/platform/contracts/api/api.types';
import { GlobalAuditService } from '../src/platform/admin/services/globalAudit.service';

const ALWAYS_FORBIDDEN_DETAIL_KEYS = new Set([
  'passwordHash',
  'password',
  'diagnosticReason',
  'backfillBatchId',
  'entitlementsSnapshot',
  'createdByUserId',
]);

const ENTITLEMENT_SCOPED_ADMIN_KEYS = new Set(['overrideReason', 'updatedByUserId']);

function assertNoForbiddenKeysDeep(
  obj: unknown,
  path = 'root',
  options: { allowAdminEntitlementFields?: boolean } = {}
): void {
  if (!obj || typeof obj !== 'object') {
    return;
  }
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) =>
      assertNoForbiddenKeysDeep(item, `${path}[${idx}]`, options)
    );
    return;
  }
  const isAdminEntitlementItem =
    Boolean(options.allowAdminEntitlementFields) &&
    /^(?:root|root\.data)\.entitlements\[\d+\]$/.test(path);

  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const isForbidden =
      ALWAYS_FORBIDDEN_DETAIL_KEYS.has(k) ||
      (!isAdminEntitlementItem && ENTITLEMENT_SCOPED_ADMIN_KEYS.has(k));

    assert.equal(
      isForbidden,
      false,
      `Forbidden internal key "${k}" leaked at ${path}.${k}`
    );
    assertNoForbiddenKeysDeep(v, `${path}.${k}`, options);
  }
}

describe('Phase 1C.4b.1 — Global Audit Helper & Organization Administration', () => {
  let appServer: Server;
  let baseUrl = '';

  const createdUserIds: string[] = [];
  const createdOrgIds: string[] = [];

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

  let orgHealthyId = '';
  let orgExpiredSubId = '';
  let orgMissingSubId = '';
  let orgCorruptSubId = '';

  async function registerAndLogin(prefix: string) {
    const email = `p1c4b1_${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}@tarunaerp.com`;
    const password = 'Password123!';
    const reg = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, firstName: 'P1C4B1', lastName: prefix }),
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

  async function createOrgAs(token: string, name: string): Promise<string> {
    const cleanSlugPart = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 18)
      .replace(/-+$/g, '');
    const slug = `p1c4b1-${cleanSlugPart}-${Date.now().toString(36)}-${Math.random()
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
    assert.equal(res.status, 201, `Org create failed for ${name}`);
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
    assert.ok(roleRow, `Missing role ${roleSlug}`);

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

    // Platform Owner accounts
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
    // Issue stale JWT claiming PLATFORM_OWNER while DB remains USER
    demotedPlatformOwnerToken = generateAccessToken({
      id: demotedPlatformOwnerId,
      email: demotedPo.email,
      platformRole: 'PLATFORM_OWNER',
    });

    // Tenant accounts
    const tOwner = await registerAndLogin('tenant_owner');
    tenantOwnerId = tOwner.userId;
    tenantOwnerToken = tOwner.token;

    const tAdmin = await registerAndLogin('tenant_admin');
    tenantAdminId = tAdmin.userId;
    tenantAdminToken = tAdmin.token;

    const tMember = await registerAndLogin('tenant_member');
    tenantMemberId = tMember.userId;
    tenantMemberToken = tMember.token;

    // Organizations
    orgHealthyId = await createOrgAs(tenantOwnerToken, 'Healthy Admin Target');
    await addMemberRole(orgHealthyId, tenantAdminId, 'admin');
    await addMemberRole(orgHealthyId, tenantMemberId, 'member');

    orgExpiredSubId = await createOrgAs(tenantOwnerToken, 'Expired Sub Org');
    const pastStart = new Date(Date.now() - 16 * 24 * 60 * 60 * 1000);
    const pastEnd = new Date(Date.now() - 48 * 60 * 60 * 1000);
    await db
      .update(organizationSubscriptions)
      .set({
        status: 'EXPIRED',
        endedAt: pastEnd,
        trialStartsAt: pastStart,
        trialEndsAt: pastEnd,
        currentPeriodStart: pastStart,
        currentPeriodEnd: pastEnd,
      })
      .where(eq(organizationSubscriptions.organizationId, orgExpiredSubId));

    orgMissingSubId = await createOrgAs(tenantOwnerToken, 'Missing Sub Org');
    await db
      .delete(organizationEntitlements)
      .where(eq(organizationEntitlements.organizationId, orgMissingSubId));
    await db
      .delete(organizationSubscriptions)
      .where(eq(organizationSubscriptions.organizationId, orgMissingSubId));

    orgCorruptSubId = await createOrgAs(tenantOwnerToken, 'Corrupt Sub Org');
    await db
      .delete(organizationEntitlements)
      .where(
        and(
          eq(organizationEntitlements.organizationId, orgCorruptSubId),
          eq(organizationEntitlements.moduleKey, 'website')
        )
      );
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

  describe('1. Authorization & Global Isolation', () => {
    it('Rejects unauthenticated, inactive Platform Owner, demoted Platform Owner, and tenant roles across detail, status, and audit endpoints', async () => {
      const endpoints = [
        {
          method: 'GET',
          path: `/api/v1/platform/admin/organizations/${orgHealthyId}`,
        },
        {
          method: 'PATCH',
          path: `/api/v1/platform/admin/organizations/${orgHealthyId}/status`,
          body: { status: 'SUSPENDED', reason: 'Auth test' },
        },
        {
          method: 'GET',
          path: '/api/v1/platform/admin/audit-logs',
        },
      ];

      for (const ep of endpoints) {
        const unauth = await fetch(`${baseUrl}${ep.path}`, {
          method: ep.method,
          headers: ep.body ? { 'Content-Type': 'application/json' } : undefined,
          body: ep.body ? JSON.stringify(ep.body) : undefined,
        });
        assert.equal(unauth.status, 401, `Expected 401 unauth on ${ep.method} ${ep.path}`);

        const inactive = await fetch(`${baseUrl}${ep.path}`, {
          method: ep.method,
          headers: {
            Authorization: `Bearer ${inactivePlatformOwnerToken}`,
            ...(ep.body ? { 'Content-Type': 'application/json' } : {}),
          },
          body: ep.body ? JSON.stringify(ep.body) : undefined,
        });
        assert.equal(inactive.status, 401, `Expected 401 inactive on ${ep.method} ${ep.path}`);

        for (const [label, tok, extraHeaders] of [
          ['Demoted Platform Owner', demotedPlatformOwnerToken, {}],
          ['Tenant Owner', tenantOwnerToken, { 'X-Organization-ID': orgHealthyId }],
          ['Tenant Admin', tenantAdminToken, { 'X-Organization-ID': orgHealthyId }],
          ['Tenant Member', tenantMemberToken, { 'X-Organization-ID': orgHealthyId }],
        ] as Array<[string, string, Record<string, string>]>) {
          const denied = await fetch(`${baseUrl}${ep.path}`, {
            method: ep.method,
            headers: {
              Authorization: `Bearer ${tok}`,
              ...extraHeaders,
              ...(ep.body ? { 'Content-Type': 'application/json' } : {}),
            },
            body: ep.body ? JSON.stringify(ep.body) : undefined,
          });
          assert.equal(
            denied.status,
            403,
            `Expected 403 for ${label} on ${ep.method} ${ep.path}, got ${denied.status}`
          );
        }
      }
    });

    it('Valid Platform Owner succeeds without tenant context and ignores bogus X-Organization-ID header', async () => {
      const noHeaderRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgHealthyId}`,
        {
          headers: { Authorization: `Bearer ${platformOwnerToken}` },
        }
      );
      assert.equal(noHeaderRes.status, 200);

      const bogusHeaderRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgHealthyId}`,
        {
          headers: {
            Authorization: `Bearer ${platformOwnerToken}`,
            'X-Organization-ID': '00000000-0000-4000-8000-999999999999',
          },
        }
      );
      assert.equal(bogusHeaderRes.status, 200);
    });
  });

  describe('2. Organization Status Mutation, Validation & Subscription Preservation', () => {
    it('Rejects invalid UUID, missing/blank/oversized reason (422), unknown org (404), and no-op status transitions (409)', async () => {
      const badUuid = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/not-a-uuid/status`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify({ status: 'SUSPENDED', reason: 'Valid reason' }),
        }
      );
      assert.equal(badUuid.status, 422);

      for (const badBody of [
        { status: 'SUSPENDED' },
        { status: 'SUSPENDED', reason: '' },
        { status: 'SUSPENDED', reason: '    ' },
        { status: 'SUSPENDED', reason: 'x'.repeat(501) },
      ]) {
        const res = await fetch(
          `${baseUrl}/api/v1/platform/admin/organizations/${orgHealthyId}/status`,
          {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${platformOwnerToken}`,
            },
            body: JSON.stringify(badBody),
          }
        );
        assert.equal(res.status, 422, `Expected 422 for ${JSON.stringify(badBody).slice(0, 60)}`);
      }

      const unknownRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${crypto.randomUUID()}/status`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify({ status: 'SUSPENDED', reason: 'Unknown org probe' }),
        }
      );
      assert.equal(unknownRes.status, 404);

      // Org is currently ACTIVE -> setting ACTIVE again must return 409 Conflict
      const noopRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgHealthyId}/status`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify({ status: 'ACTIVE', reason: 'No-op probe' }),
        }
      );
      assert.equal(noopRes.status, 409);
    });

    it('Suspends ACTIVE org and reactivates SUSPENDED org with audit logs, leaving subscription & entitlement rows untouched', async () => {
      const [subBefore] = await db
        .select()
        .from(organizationSubscriptions)
        .where(eq(organizationSubscriptions.organizationId, orgExpiredSubId));
      const entsBefore = await db
        .select()
        .from(organizationEntitlements)
        .where(eq(organizationEntitlements.organizationId, orgExpiredSubId));

      // Suspend org with EXPIRED subscription
      const suspRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgExpiredSubId}/status`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
            'X-Request-ID': 'p1c4b1-corr-suspend-1',
            'User-Agent': 'TarunaERP-AuditTest/1.0',
          },
          body: JSON.stringify({
            status: 'SUSPENDED',
            reason: '  Billing dispute review  ',
          }),
        }
      );
      assert.equal(suspRes.status, 200);
      assert.equal(((await suspRes.json()) as any).data.status, 'SUSPENDED');

      const [suspAudit] = await db
        .select()
        .from(platformGlobalAuditLogs)
        .where(
          and(
            eq(platformGlobalAuditLogs.targetOrganizationId, orgExpiredSubId),
            eq(platformGlobalAuditLogs.action, 'ORGANIZATION_SUSPENDED')
          )
        )
        .orderBy(desc(platformGlobalAuditLogs.createdAt))
        .limit(1);
      assert.ok(suspAudit);
      assert.equal(suspAudit.actorUserId, platformOwnerId);
      assert.equal(suspAudit.actorEmailSnapshot, platformOwnerEmail);
      assert.equal(suspAudit.actorPlatformRole, 'PLATFORM_OWNER');
      assert.equal(suspAudit.targetType, 'ORGANIZATION');
      assert.equal(suspAudit.targetId, orgExpiredSubId);
      assert.equal(suspAudit.reason, 'Billing dispute review');
      assert.equal(suspAudit.correlationId, 'p1c4b1-corr-suspend-1');
      assert.equal(suspAudit.userAgent, 'TarunaERP-AuditTest/1.0');
      assert.ok(suspAudit.ipAddress);
      assert.deepEqual(suspAudit.oldValues, { status: 'ACTIVE' });
      assert.deepEqual(suspAudit.newValues, { status: 'SUSPENDED' });

      // Reactivate org -> subscription MUST remain EXPIRED (never auto-reactivated!)
      const reactRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgExpiredSubId}/status`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
            'X-Request-ID': 'p1c4b1-corr-reactivate-1',
          },
          body: JSON.stringify({
            status: 'ACTIVE',
            reason: 'Compliance check passed',
          }),
        }
      );
      assert.equal(reactRes.status, 200);
      assert.equal(((await reactRes.json()) as any).data.status, 'ACTIVE');

      const [reactAudit] = await db
        .select()
        .from(platformGlobalAuditLogs)
        .where(
          and(
            eq(platformGlobalAuditLogs.targetOrganizationId, orgExpiredSubId),
            eq(platformGlobalAuditLogs.action, 'ORGANIZATION_REACTIVATED')
          )
        )
        .orderBy(desc(platformGlobalAuditLogs.createdAt))
        .limit(1);
      assert.ok(reactAudit);
      assert.equal(reactAudit.reason, 'Compliance check passed');
      assert.deepEqual(reactAudit.oldValues, { status: 'SUSPENDED' });
      assert.deepEqual(reactAudit.newValues, { status: 'ACTIVE' });

      const [subAfter] = await db
        .select()
        .from(organizationSubscriptions)
        .where(eq(organizationSubscriptions.organizationId, orgExpiredSubId));
      const entsAfter = await db
        .select()
        .from(organizationEntitlements)
        .where(eq(organizationEntitlements.organizationId, orgExpiredSubId));

      assert.deepEqual(subAfter, subBefore);
      assert.deepEqual(entsAfter, entsBefore);
    });

    it('Rolls back organization status update atomically when global audit insertion fails', async () => {
      const [orgBefore] = await db
        .select()
        .from(organizations)
        .where(eq(organizations.id, orgHealthyId));
      assert.equal(orgBefore.status, 'ACTIVE');

      const auditsBefore = await db
        .select()
        .from(platformGlobalAuditLogs)
        .where(eq(platformGlobalAuditLogs.targetOrganizationId, orgHealthyId));

      const origRecord = GlobalAuditService.prototype.record;
      GlobalAuditService.prototype.record = async () => {
        throw new Error('Simulated global audit failure');
      };

      try {
        const res = await fetch(
          `${baseUrl}/api/v1/platform/admin/organizations/${orgHealthyId}/status`,
          {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${platformOwnerToken}`,
            },
            body: JSON.stringify({
              status: 'SUSPENDED',
              reason: 'Should roll back completely',
            }),
          }
        );
        assert.equal(res.status, 500);
      } finally {
        GlobalAuditService.prototype.record = origRecord;
      }

      const [orgAfter] = await db
        .select()
        .from(organizations)
        .where(eq(organizations.id, orgHealthyId));
      assert.equal(orgAfter.status, 'ACTIVE');

      const auditsAfter = await db
        .select()
        .from(platformGlobalAuditLogs)
        .where(eq(platformGlobalAuditLogs.targetOrganizationId, orgHealthyId));
      assert.equal(auditsAfter.length, auditsBefore.length);
    });
  });

  describe('3. Organization Detail Inspection', () => {
    it('Returns safe detail for healthy org, 404/422 for missing/bad UUID, MISSING without fabricating rows, and CORRUPT without leaking diagnostics', async () => {
      const badUuid = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/invalid-id`,
        {
          headers: { Authorization: `Bearer ${platformOwnerToken}` },
        }
      );
      assert.equal(badUuid.status, 422);

      const notFound = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${crypto.randomUUID()}`,
        {
          headers: { Authorization: `Bearer ${platformOwnerToken}` },
        }
      );
      assert.equal(notFound.status, 404);

      // Healthy org
      const healthyRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgHealthyId}`,
        {
          headers: { Authorization: `Bearer ${platformOwnerToken}` },
        }
      );
      assert.equal(healthyRes.status, 200);
      const healthyData = ((await healthyRes.json()) as any).data;
      assertNoForbiddenKeysDeep(healthyData, 'root', { allowAdminEntitlementFields: true });
      assert.equal(healthyData.organization.id, orgHealthyId);
      assert.equal(healthyData.membershipSummary.activeMembers, 3);
      assert.equal(healthyData.membershipSummary.owners.length, 1);
      assert.equal(healthyData.membershipSummary.owners[0].userId, tenantOwnerId);
      assert.equal(healthyData.subscriptionIntegrity.status, 'VALID');
      assert.equal(healthyData.subscriptionIntegrity.valid, true);
      assert.equal(healthyData.currentSubscription.planCode, 'FREE_TRIAL');
      assert.equal(healthyData.entitlements.length, SUPPORTED_ENTITLEMENT_CATALOG.length);
      for (const ent of healthyData.entitlements) {
        assert.ok('overrideReason' in ent);
        assert.ok('updatedByUserId' in ent);
        assert.equal(typeof ent.planDefaultEnabled, 'boolean');
      }
      assert.ok(Array.isArray(healthyData.subscriptionHistory));
      assert.ok(healthyData.subscriptionHistory.length >= 1);
      assert.ok(Array.isArray(healthyData.recentAuditLogs));

      // Tenant-facing subscription summary must NEVER expose overrideReason or updatedByUserId
      const tenantSummaryRes = await fetch(
        `${baseUrl}/api/v1/organizations/${orgHealthyId}/subscription`,
        {
          headers: { Authorization: `Bearer ${tenantOwnerToken}` },
        }
      );
      assert.equal(tenantSummaryRes.status, 200);
      const tenantSummaryData = ((await tenantSummaryRes.json()) as any).data;
      assertNoForbiddenKeysDeep(tenantSummaryData, 'root', {
        allowAdminEntitlementFields: false,
      });

      // Missing subscription -> does NOT fabricate subscription or entitlement rows
      const missingRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgMissingSubId}`,
        {
          headers: { Authorization: `Bearer ${platformOwnerToken}` },
        }
      );
      assert.equal(missingRes.status, 200);
      const missingData = ((await missingRes.json()) as any).data;
      assert.equal(missingData.subscriptionIntegrity.status, 'MISSING');
      assert.equal(missingData.subscriptionIntegrity.valid, false);
      assert.equal(missingData.subscriptionIntegrity.code, StandardErrorCode.SUBSCRIPTION_REQUIRED);
      assert.equal(missingData.currentSubscription, null);
      assert.deepEqual(missingData.entitlements, []);

      const persistedMissingSubs = await db
        .select()
        .from(organizationSubscriptions)
        .where(eq(organizationSubscriptions.organizationId, orgMissingSubId));
      const persistedMissingEnts = await db
        .select()
        .from(organizationEntitlements)
        .where(eq(organizationEntitlements.organizationId, orgMissingSubId));
      assert.equal(persistedMissingSubs.length, 0);
      assert.equal(persistedMissingEnts.length, 0);

      // Corrupt subscription -> NOT reported as healthy, zero raw DB details exposed
      const corruptRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgCorruptSubId}`,
        {
          headers: { Authorization: `Bearer ${platformOwnerToken}` },
        }
      );
      assert.equal(corruptRes.status, 200);
      const corruptBody = (await corruptRes.json()) as any;
      assertNoForbiddenKeysDeep(corruptBody, 'root', { allowAdminEntitlementFields: true });
      assert.equal(corruptBody.data.subscriptionIntegrity.status, 'CORRUPT');
      assert.equal(corruptBody.data.subscriptionIntegrity.valid, false);
      assert.equal(
        corruptBody.data.subscriptionIntegrity.code,
        StandardErrorCode.SUBSCRIPTION_INTEGRITY_ERROR
      );
      assert.equal(corruptBody.data.currentSubscription, null);
      assert.equal(
        corruptBody.data.entitlements.length,
        SUPPORTED_ENTITLEMENT_CATALOG.length - 1
      );
      for (const ent of corruptBody.data.entitlements) {
        assert.equal(ent.planDefaultEnabled, null);
      }
      assert.equal(JSON.stringify(corruptBody).includes('Integrity error:'), false);
    });
  });

  describe('4. Global Audit Logs Query & Sensitive Field Sanitization', () => {
    it('Supports pagination, filtering, stable ordering, query validation, and strips sensitive fields', async () => {
      const service = new GlobalAuditService();
      await db.transaction(async (tx) => {
        await service.record(tx, {
          actor: {
            userId: platformOwnerId,
            email: platformOwnerEmail,
            platformRole: 'PLATFORM_OWNER',
          },
          action: 'P1C4B1_FILTER_CHECK',
          targetType: 'ORGANIZATION',
          targetId: orgHealthyId,
          targetOrganizationId: orgHealthyId,
          reason: 'Synthetic filter test with nested secret scrubbing',
          oldValues: {
            status: 'ACTIVE',
            passwordHash: 'should-be-stripped',
            secret: 'strip-me',
          },
          newValues: {
            status: 'ACTIVE',
            nested: {
              apiKey: 'strip-nested',
              safeField: 'kept',
            },
          },
        });
      });

      // Invalid query params rejected with 422
      const badLimit = await fetch(
        `${baseUrl}/api/v1/platform/admin/audit-logs?limit=101`,
        {
          headers: { Authorization: `Bearer ${platformOwnerToken}` },
        }
      );
      assert.equal(badLimit.status, 422);

      const badRange = await fetch(
        `${baseUrl}/api/v1/platform/admin/audit-logs?from=2027-01-02T00:00:00.000Z&to=2027-01-01T00:00:00.000Z`,
        {
          headers: { Authorization: `Bearer ${platformOwnerToken}` },
        }
      );
      assert.equal(badRange.status, 422);

      // Filter by targetOrganizationId + targetType + actorUserId + action
      const filteredRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/audit-logs?targetType=ORGANIZATION&targetOrganizationId=${orgHealthyId}&actorUserId=${platformOwnerId}&action=P1C4B1_FILTER_CHECK`,
        {
          headers: { Authorization: `Bearer ${platformOwnerToken}` },
        }
      );
      assert.equal(filteredRes.status, 200);
      const filteredJson = (await filteredRes.json()) as any;
      assert.equal(filteredJson.data.length, 1);
      const entry = filteredJson.data[0];
      assert.equal(entry.action, 'P1C4B1_FILTER_CHECK');
      assert.equal(entry.oldValues.status, 'ACTIVE');
      assert.equal(entry.oldValues.passwordHash, undefined);
      assert.equal(entry.oldValues.secret, undefined);
      assert.equal(entry.newValues.nested.apiKey, undefined);
      assert.equal(entry.newValues.nested.safeField, 'kept');

      // Pagination across orgExpiredSubId events (created, suspended, reactivated >= 3 records)
      const page1Res = await fetch(
        `${baseUrl}/api/v1/platform/admin/audit-logs?targetOrganizationId=${orgExpiredSubId}&page=1&limit=2`,
        {
          headers: { Authorization: `Bearer ${platformOwnerToken}` },
        }
      );
      const page2Res = await fetch(
        `${baseUrl}/api/v1/platform/admin/audit-logs?targetOrganizationId=${orgExpiredSubId}&page=2&limit=2`,
        {
          headers: { Authorization: `Bearer ${platformOwnerToken}` },
        }
      );
      assert.equal(page1Res.status, 200);
      assert.equal(page2Res.status, 200);
      const page1 = (await page1Res.json()) as any;
      const page2 = (await page2Res.json()) as any;
      assert.equal(page1.data.length, 2);
      assert.ok(page1.meta.total >= 3);
      assert.ok(page2.data.length >= 1);

      const page1Ids = new Set(page1.data.map((r: any) => r.id));
      for (const r of page2.data) {
        assert.equal(page1Ids.has(r.id), false, 'Duplicate record across pages');
      }
      assert.ok(
        new Date(page1.data[0].createdAt).getTime() >=
          new Date(page1.data[1].createdAt).getTime()
      );
    });
  });
});
