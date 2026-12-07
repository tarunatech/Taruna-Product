import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { Server } from 'node:http';
import { eq, and, inArray } from 'drizzle-orm';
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
import { requireAuth } from '../src/common/middleware/auth.middleware';
import { requireOrganization } from '../src/common/middleware/organizationContext.middleware';
import {
  requireActiveSubscription,
  requireModule,
} from '../src/common/middleware/subscription.middleware';
import { errorHandler } from '../src/common/middleware/error.middleware';
import { StandardErrorCode } from '../src/platform/contracts/api/api.types';
import { generateAccessToken } from '../src/common/auth/tokens';
import { AuthRepository } from '../src/modules/auth/repositories/auth.repository';

describe('Phase 1C.3 — Subscription & Module Enforcement Middleware Tests', () => {
  let appServer: Server;
  let baseUrl = '';
  let harnessServer: Server;
  let harnessUrl = '';

  const createdUserIds: string[] = [];
  const createdOrgIds: string[] = [];
  const createdSettingOrgIds: string[] = [];

  let ownerUserId = '';
  let ownerToken = '';
  let adminUserId = '';
  let adminToken = '';
  let memberUserId = '';
  let memberToken = '';
  let platformOwnerId = '';
  let platformOwnerToken = '';

  let orgTrialId = '';
  let orgExpiredId = '';
  let orgDisabledModulesId = '';
  let orgSuspendedEntityId = '';
  let orgCorruptId = '';

  async function registerAndLogin(emailPrefix: string) {
    const email = `p1c3_mw_${emailPrefix}_${Date.now()}@tarunaerp.com`;
    const password = 'Password123!';
    const reg = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, firstName: 'P1C3', lastName: emailPrefix }),
    });
    assert.equal(reg.status, 201);
    const userId = ((await reg.json()) as any).data.id;
    createdUserIds.push(userId);

    const login = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    assert.equal(login.status, 200);
    const token = ((await login.json()) as any).data.accessToken;
    return { userId, email, token };
  }

  async function createOrgAsOwner(name: string) {
    const res = await fetch(`${baseUrl}/api/v1/organizations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        name,
        slug: `p1c3-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`,
      }),
    });
    assert.equal(res.status, 201);
    const orgId = ((await res.json()) as any).data.id;
    createdOrgIds.push(orgId);
    return orgId;
  }

  async function attachMemberWithRole(orgId: string, userId: string, roleSlug: 'admin' | 'member') {
    const [role] = await db
      .select()
      .from(roles)
      .where(and(eq(roles.organizationId, orgId), eq(roles.slug, roleSlug)));
    assert.ok(role);

    const [membership] = await db
      .insert(organizationMemberships)
      .values({
        organizationId: orgId,
        userId,
        status: 'ACTIVE',
        joinedAt: new Date(),
      })
      .returning();

    await db.insert(organizationMembershipRoles).values({
      membershipId: membership.id,
      roleId: role.id,
    });
  }

  async function withEnforcementEnabled(fn: () => Promise<void>) {
    const prev = process.env.SUBSCRIPTION_ENFORCEMENT_ENABLED;
    process.env.SUBSCRIPTION_ENFORCEMENT_ENABLED = 'true';
    try {
      await fn();
    } finally {
      if (prev === undefined) {
        delete process.env.SUBSCRIPTION_ENFORCEMENT_ENABLED;
      } else {
        process.env.SUBSCRIPTION_ENFORCEMENT_ENABLED = prev;
      }
    }
  }

  before(async () => {
    const app = createApp();
    await new Promise<void>((resolve) => {
      appServer = app.listen(0, () => {
        const addr = appServer.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://localhost:${addr.port}`;
        }
        resolve();
      });
    });

    // Harness app for unmounted catalog modules (inventory, ecommerce, website) & unknown pair
    const harness = express();
    harness.use(express.json());
    const enabledOpts = { isEnforcementEnabled: () => true };
    harness.get(
      '/inventory-check',
      requireAuth,
      requireOrganization,
      requireActiveSubscription(enabledOpts),
      requireModule('ERP', 'inventory', enabledOpts),
      (_req, res) => res.status(200).json({ success: true })
    );
    harness.get(
      '/ecommerce-check',
      requireAuth,
      requireOrganization,
      requireActiveSubscription(enabledOpts),
      requireModule('E-COMMERCE', 'ecommerce', enabledOpts),
      (_req, res) => res.status(200).json({ success: true })
    );
    harness.get(
      '/website-check',
      requireAuth,
      requireOrganization,
      requireActiveSubscription(enabledOpts),
      requireModule('WEBSITE', 'website', enabledOpts),
      (_req, res) => res.status(200).json({ success: true })
    );
    harness.get(
      '/unknown-module-check',
      requireAuth,
      requireOrganization,
      requireActiveSubscription(enabledOpts),
      requireModule('UNKNOWN_PRODUCT', 'unknown_module', enabledOpts),
      (_req, res) => res.status(200).json({ success: true })
    );
    harness.use(errorHandler);

    await new Promise<void>((resolve) => {
      harnessServer = harness.listen(0, () => {
        const addr = harnessServer.address();
        if (addr && typeof addr === 'object') {
          harnessUrl = `http://localhost:${addr.port}`;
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

    // Isolated synthetic user for in-process Platform Owner check (never writes PLATFORM_OWNER to shared users table)
    const po = await registerAndLogin('po');
    platformOwnerId = po.userId;
    platformOwnerToken = generateAccessToken({
      id: platformOwnerId,
      email: po.email,
      platformRole: 'PLATFORM_OWNER',
    });

    // 1. Valid active trial org
    orgTrialId = await createOrgAsOwner('Active Trial');
    await attachMemberWithRole(orgTrialId, adminUserId, 'admin');
    await attachMemberWithRole(orgTrialId, memberUserId, 'member');

    // 2. Expired trial org (stored status TRIALING, trialEndsAt in the past)
    orgExpiredId = await createOrgAsOwner('Expired Trial');
    await attachMemberWithRole(orgExpiredId, adminUserId, 'admin');
    await attachMemberWithRole(orgExpiredId, memberUserId, 'member');
    const pastStart = new Date(Date.now() - 20 * 86_400_000);
    const pastEnd = new Date(Date.now() - 1000);
    await db
      .update(organizationSubscriptions)
      .set({
        trialStartsAt: pastStart,
        trialEndsAt: pastEnd,
        currentPeriodStart: pastStart,
        currentPeriodEnd: pastEnd,
      })
      .where(eq(organizationSubscriptions.organizationId, orgExpiredId));

    // 3. Active trial org with all 4 mounted ERP modules + ecommerce/website disabled via MANUAL_OVERRIDE
    orgDisabledModulesId = await createOrgAsOwner('Disabled Modules');
    await db
      .update(organizationEntitlements)
      .set({
        isEnabled: false,
        source: 'MANUAL_OVERRIDE',
        overrideReason: 'Disabled for module gate test',
      })
      .where(
        and(
          eq(organizationEntitlements.organizationId, orgDisabledModulesId),
          inArray(organizationEntitlements.moduleKey, ['sales', 'crm', 'purchase', 'hr', 'inventory'])
        )
      );

    // 4. Organization suspended at tenant record level
    orgSuspendedEntityId = await createOrgAsOwner('Suspended Org Entity');
    await db
      .update(organizations)
      .set({ status: 'SUSPENDED' })
      .where(eq(organizations.id, orgSuspendedEntityId));

    // 5. Corrupt subscription integrity org (missing 1 of 7 entitlement rows)
    orgCorruptId = await createOrgAsOwner('Corrupt Integrity Org');
    await db
      .delete(organizationEntitlements)
      .where(
        and(
          eq(organizationEntitlements.organizationId, orgCorruptId),
          eq(organizationEntitlements.moduleKey, 'website')
        )
      );
    createdSettingOrgIds.push(orgTrialId, orgExpiredId);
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
      await db.delete(users).where(inArray(users.id, createdUserIds));
    }

    if (appServer) {
      await new Promise<void>((resolve) => appServer.close(() => resolve()));
    }
    if (harnessServer) {
      await new Promise<void>((resolve) => harnessServer.close(() => resolve()));
    }
  });

  it('Enforcement disabled (default=false): expired and module-disabled orgs still pass, while auth and RBAC still enforce', async () => {
    // Expired org still accesses mounted domain route when enforcement is false
    const salesRes = await fetch(`${baseUrl}/api/v1/sales/orders`, {
      headers: {
        Authorization: `Bearer ${ownerToken}`,
        'X-Organization-ID': orgExpiredId,
      },
    });
    assert.equal(salesRes.status, 200);

    // Member still blocked by existing RBAC role permissions even when enforcement is false
    const roleMutRes = await fetch(`${baseUrl}/api/v1/roles`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${memberToken}`,
        'X-Organization-ID': orgTrialId,
      },
      body: JSON.stringify({ name: 'ShouldFailRbac', slug: 'fail-rbac' }),
    });
    assert.equal(roleMutRes.status, 403);
    const rbacJson = (await roleMutRes.json()) as any;
    assert.equal(rbacJson.error.code, StandardErrorCode.FORBIDDEN);

    // Unauthenticated still 401
    const unauth = await fetch(`${baseUrl}/api/v1/crm/leads`);
    assert.equal(unauth.status, 401);
  });

  it('Enforcement enabled: active org allowed, expired blocks Owner/Admin/Member, and Owner cannot bypass disabled modules', async () => {
    await withEnforcementEnabled(async () => {
      // 1. Active trial org accesses all 4 mounted module routers cleanly
      for (const path of [
        '/api/v1/sales/orders',
        '/api/v1/crm/leads',
        '/api/v1/purchase/orders',
        '/api/v1/hr/employees',
      ]) {
        const res = await fetch(`${baseUrl}${path}`, {
          headers: {
            Authorization: `Bearer ${ownerToken}`,
            'X-Organization-ID': orgTrialId,
          },
        });
        assert.equal(res.status, 200, `Expected 200 on ${path} for active trial`);
      }

      // 2. Expired org: Owner, Admin, and Member are ALL denied with 403 SUBSCRIPTION_EXPIRED
      for (const [label, tok] of [
        ['Owner', ownerToken],
        ['Admin', adminToken],
        ['Member', memberToken],
      ] as const) {
        const expRes = await fetch(`${baseUrl}/api/v1/sales/orders`, {
          headers: {
            Authorization: `Bearer ${tok}`,
            'X-Organization-ID': orgExpiredId,
          },
        });
        assert.equal(expRes.status, 403, `Expected 403 for ${label} on expired org`);
        const json = (await expRes.json()) as any;
        assert.equal(json.success, false);
        assert.equal(json.statusCode, 403);
        assert.equal(json.error.code, StandardErrorCode.SUBSCRIPTION_EXPIRED);
        assert.notEqual(json.error.code, StandardErrorCode.FORBIDDEN);
        assert.ok(json.timestamp);
      }

      // 3. Disabled module entitlements: Tenant Owner CANNOT bypass ERP:sales/crm/purchase/hr
      for (const path of [
        '/api/v1/sales/orders',
        '/api/v1/crm/leads',
        '/api/v1/purchase/orders',
        '/api/v1/hr/employees',
      ]) {
        const modRes = await fetch(`${baseUrl}${path}`, {
          headers: {
            Authorization: `Bearer ${ownerToken}`,
            'X-Organization-ID': orgDisabledModulesId,
          },
        });
        assert.equal(modRes.status, 403, `Expected Owner denied on disabled ${path}`);
        const modJson = (await modRes.json()) as any;
        assert.equal(modJson.error.code, StandardErrorCode.MODULE_NOT_ENTITLED);
      }

      // 4. Unmounted canonical pairs + unknown pair on harness
      const invAllowed = await fetch(`${harnessUrl}/inventory-check`, {
        headers: { Authorization: `Bearer ${ownerToken}`, 'X-Organization-ID': orgTrialId },
      });
      assert.equal(invAllowed.status, 200);

      for (const p of ['/inventory-check', '/ecommerce-check', '/website-check', '/unknown-module-check']) {
        const modDenied = await fetch(`${harnessUrl}${p}`, {
          headers: {
            Authorization: `Bearer ${ownerToken}`,
            'X-Organization-ID': orgDisabledModulesId,
          },
        });
        assert.equal(modDenied.status, 403, `Expected 403 on ${p}`);
        const j = (await modDenied.json()) as any;
        assert.equal(j.error.code, StandardErrorCode.MODULE_NOT_ENTITLED);
      }

      // 5. Integrity failure returns HTTP 500 SUBSCRIPTION_INTEGRITY_ERROR without leaking SQL/internal details
      const corruptRes = await fetch(`${baseUrl}/api/v1/sales/orders`, {
        headers: {
          Authorization: `Bearer ${ownerToken}`,
          'X-Organization-ID': orgCorruptId,
        },
      });
      assert.equal(corruptRes.status, 500);
      const corruptJson = (await corruptRes.json()) as any;
      assert.equal(corruptJson.success, false);
      assert.equal(corruptJson.statusCode, 500);
      assert.equal(corruptJson.error.code, StandardErrorCode.SUBSCRIPTION_INTEGRITY_ERROR);
      assert.equal(corruptJson.message, 'Organization subscription state failed integrity verification.');
    });
  });

  it('Tenant isolation / switching, Platform Owner global isolation, and core platform GET vs mutation routes', async () => {
    await withEnforcementEnabled(async () => {
      // 1. Organization switching does not reuse another organization's cached decision
      const okOrgA = await fetch(`${baseUrl}/api/v1/crm/leads`, {
        headers: { Authorization: `Bearer ${ownerToken}`, 'X-Organization-ID': orgTrialId },
      });
      assert.equal(okOrgA.status, 200);

      const failOrgB = await fetch(`${baseUrl}/api/v1/crm/leads`, {
        headers: { Authorization: `Bearer ${ownerToken}`, 'X-Organization-ID': orgExpiredId },
      });
      assert.equal(failOrgB.status, 403);
      assert.equal(((await failOrgB.json()) as any).error.code, StandardErrorCode.SUBSCRIPTION_EXPIRED);

      // 2. Platform Owner global routes work without X-Organization-ID
      const origFindById = AuthRepository.prototype.findById;
      AuthRepository.prototype.findById = async function (id: string) {
        const found = await origFindById.call(this, id);
        if (found && id === platformOwnerId) {
          return { ...found, platformRole: 'PLATFORM_OWNER' as const };
        }
        return found;
      };
      try {
        const poRes = await fetch(`${baseUrl}/api/v1/platform/admin/overview`, {
          headers: { Authorization: `Bearer ${platformOwnerToken}` },
        });
        assert.equal(poRes.status, 200);
      } finally {
        AuthRepository.prototype.findById = origFindById;
      }

      // 3. Core platform GET & recovery paths remain available on expired org
      for (const readPath of [
        '/api/v1/roles',
        '/api/v1/members',
        '/api/v1/permissions',
        '/api/v1/platform/settings',
        '/api/v1/platform/audit-logs',
        '/api/v1/platform/modules',
        '/api/v1/platform/activities',
        '/api/v1/platform/notifications',
        '/api/v1/me/permissions',
        '/api/v1/organizations',
        '/api/v1/auth/me',
      ]) {
        const r = await fetch(`${baseUrl}${readPath}`, {
          headers: {
            Authorization: `Bearer ${ownerToken}`,
            'X-Organization-ID': orgExpiredId,
          },
        });
        assert.equal(r.status, 200, `Expected GET ${readPath} to remain accessible on expired org`);
      }

      // Notification read-acknowledge remains accessible as recovery notice mechanism
      const notifPatch = await fetch(`${baseUrl}/api/v1/platform/notifications/read-all`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${ownerToken}`,
          'X-Organization-ID': orgExpiredId,
        },
      });
      assert.equal(notifPatch.status, 200);

      // 4. Core platform mutations blocked on expired org (even for Owner)
      const rolePost = await fetch(`${baseUrl}/api/v1/roles`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
          'X-Organization-ID': orgExpiredId,
        },
        body: JSON.stringify({ name: 'BlockedRole', slug: 'blocked-role' }),
      });
      assert.equal(rolePost.status, 403);
      assert.equal(((await rolePost.json()) as any).error.code, StandardErrorCode.SUBSCRIPTION_EXPIRED);

      const memberRolePost = await fetch(
        `${baseUrl}/api/v1/members/00000000-0000-0000-0000-000000000001/roles`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${ownerToken}`,
            'X-Organization-ID': orgExpiredId,
          },
          body: JSON.stringify({ roleId: '00000000-0000-0000-0000-000000000002' }),
        }
      );
      assert.equal(memberRolePost.status, 403);
      assert.equal(
        ((await memberRolePost.json()) as any).error.code,
        StandardErrorCode.SUBSCRIPTION_EXPIRED
      );

      const settingPut = await fetch(`${baseUrl}/api/v1/platform/settings/test_key`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
          'X-Organization-ID': orgExpiredId,
        },
        body: JSON.stringify({ value: 'should_fail' }),
      });
      assert.equal(settingPut.status, 403);
      assert.equal(
        ((await settingPut.json()) as any).error.code,
        StandardErrorCode.SUBSCRIPTION_EXPIRED
      );

      const attachmentPost = await fetch(`${baseUrl}/api/v1/platform/attachments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
          'X-Organization-ID': orgExpiredId,
        },
        body: JSON.stringify({ filename: 'x.txt', entityType: 'test', entityId: '1' }),
      });
      assert.equal(attachmentPost.status, 403);
      assert.equal(
        ((await attachmentPost.json()) as any).error.code,
        StandardErrorCode.SUBSCRIPTION_EXPIRED
      );

      // 5. Suspended organization still blocked on ordinary tenant routes by requireOrganization
      const suspOrgAttempt = await fetch(`${baseUrl}/api/v1/roles`, {
        headers: {
          Authorization: `Bearer ${ownerToken}`,
          'X-Organization-ID': orgSuspendedEntityId,
        },
      });
      assert.equal(suspOrgAttempt.status, 403);
    });
  });
});
