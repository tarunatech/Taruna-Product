import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Server } from 'http';
import crypto from 'node:crypto';
import { eq, sql, inArray } from 'drizzle-orm';
import { createApp } from '../src/app';
import { db } from '../src/database/db';
import { users } from '../src/database/schema';
import { AuthService } from '../src/modules/auth/services/auth.service';
import { verifyAccessToken, generateAccessToken } from '../src/common/auth/tokens';
import { bootstrapPlatformOwner } from '../src/database/bootstrap-platform-owner';
import { evaluatePlatformRoleAccess } from '../../client/src/features/auth/hooks/platformRoleAccess';

function extractCookieValue(res: Response, cookieName: string): string | null {
  const setCookie = res.headers.get('set-cookie');
  if (!setCookie) return null;
  const match = setCookie.match(new RegExp(`${cookieName}=([^;]+)`));
  return match ? match[1] : null;
}

describe('Phase 1B — Global Platform Role Tests', () => {
  let server: Server;
  let baseUrl: string;
  const authService = new AuthService();

  let tenantOwnerToken = '';
  let tenantOwnerId = '';
  let tenantAdminToken = '';
  let tenantAdminId = '';
  let orgId = '';

  let platformOwnerEmail = '';
  let platformOwnerId = '';
  let platformOwnerToken = '';
  let platformOwnerRefreshCookie = '';

  let normalUserEmail = '';
  let normalUserId = '';
  let normalUserToken = '';

  const testPassword = 'StrongPassword123!';
  const createdUserIds: string[] = [];

  before(async () => {
    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const address = server.address();
        if (address && typeof address === 'object') {
          baseUrl = `http://localhost:${address.port}`;
        }
        resolve();
      });
    });

    const suffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;

    // 1. Register Tenant Owner (tries to spoof platformRole in request body)
    const ownerReg = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: `p1b_tenant_owner_${suffix}@tarunaerp.com`,
        password: testPassword,
        firstName: 'Tenant',
        lastName: 'Owner',
        platformRole: 'PLATFORM_OWNER',
      }),
    });
    assert.equal(ownerReg.status, 201);
    const ownerRegJson = (await ownerReg.json()) as any;
    tenantOwnerId = ownerRegJson.data.id;
    createdUserIds.push(tenantOwnerId);
    assert.equal(ownerRegJson.data.platformRole, 'USER');

    const ownerLogin = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: `p1b_tenant_owner_${suffix}@tarunaerp.com`,
        password: testPassword,
      }),
    });
    const ownerLoginJson = (await ownerLogin.json()) as any;
    tenantOwnerToken = ownerLoginJson.data.accessToken;

    // Create Tenant Organization (makes tenantOwnerId an organization Owner, NOT Platform Owner)
    const orgRes = await fetch(`${baseUrl}/api/v1/organizations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tenantOwnerToken}`,
      },
      body: JSON.stringify({
        name: `Phase1B Tenant ${suffix}`,
        slug: `p1b-tenant-${suffix}`,
      }),
    });
    assert.equal(orgRes.status, 201);
    orgId = ((await orgRes.json()) as any).data.id;

    // 2. Register Normal User
    normalUserEmail = `p1b_user_${suffix}@tarunaerp.com`;
    const userReg = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: normalUserEmail,
        password: testPassword,
        firstName: 'Regular',
        lastName: 'User',
      }),
    });
    assert.equal(userReg.status, 201);
    normalUserId = ((await userReg.json()) as any).data.id;
    createdUserIds.push(normalUserId);

    const userLogin = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: normalUserEmail, password: testPassword }),
    });
    normalUserToken = ((await userLogin.json()) as any).data.accessToken;

    // 3. Register Tenant Admin (and assign Tenant Admin role inside orgId)
    const adminReg = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: `p1b_admin_${suffix}@tarunaerp.com`,
        password: testPassword,
        firstName: 'Tenant',
        lastName: 'Admin',
      }),
    });
    assert.equal(adminReg.status, 201);
    tenantAdminId = ((await adminReg.json()) as any).data.id;
    createdUserIds.push(tenantAdminId);

    // Promote inside tenant org only using Owner endpoint
    const rolesRes = await fetch(`${baseUrl}/api/v1/roles`, {
      headers: {
        Authorization: `Bearer ${tenantOwnerToken}`,
        'X-Organization-ID': orgId,
      },
    });
    const rolesJson = (await rolesRes.json()) as any;
    const adminRole = rolesJson.data.find((r: any) => r.slug === 'admin');
    assert.ok(adminRole);

    const adminLogin = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: `p1b_admin_${suffix}@tarunaerp.com`,
        password: testPassword,
      }),
    });
    tenantAdminToken = ((await adminLogin.json()) as any).data.accessToken;

    // Create membership + assign admin role via Drizzle for test setup
    const { organizationMemberships, organizationMembershipRoles } = await import('../src/database/schema');
    const [adminMembership] = await db
      .insert(organizationMemberships)
      .values({ organizationId: orgId, userId: tenantAdminId, status: 'ACTIVE' })
      .returning();
    await db
      .insert(organizationMembershipRoles)
      .values({ membershipId: adminMembership.id, roleId: adminRole.id });

    // 4. Register dedicated Platform Owner candidate (NOT a member of orgId)
    platformOwnerEmail = `p1b_platform_owner_${suffix}@tarunaerp.com`;
    const poReg = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: platformOwnerEmail,
        password: testPassword,
        firstName: 'Platform',
        lastName: 'Owner',
      }),
    });
    assert.equal(poReg.status, 201);
    platformOwnerId = ((await poReg.json()) as any).data.id;
    createdUserIds.push(platformOwnerId);
  });

  after(async () => {
    if (createdUserIds.length > 0) {
      await db
        .update(users)
        .set({ platformRole: 'USER', status: 'ACTIVE', updatedAt: new Date() })
        .where(inArray(users.id, createdUserIds));
    }
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  describe('1. Schema, Defaults & Database Constraints', () => {
    it('Newly registered users default to USER even when client submits platformRole=PLATFORM_OWNER', async () => {
      const [dbOwner] = await db.select().from(users).where(eq(users.id, tenantOwnerId));
      assert.equal(dbOwner.platformRole, 'USER');
    });

    it('Database check constraint rejects invalid platform_role values', async () => {
      await assert.rejects(
        async () => {
          await db.execute(
            sql`UPDATE users SET platform_role = 'SUPER_ADMIN' WHERE id = ${normalUserId}`
          );
        },
        /users_platform_role_check|violates check constraint/i
      );
    });
  });

  describe('2. Secure Platform Owner Bootstrap', () => {
    it('Invalid or missing configuration fails safely without modifying data', async () => {
      const prevEnv = process.env.PLATFORM_OWNER_EMAIL;
      delete process.env.PLATFORM_OWNER_EMAIL;
      try {
        await assert.rejects(
          async () => bootstrapPlatformOwner({ email: '' }),
          /PLATFORM_OWNER_EMAIL is not configured/i
        );
        await assert.rejects(
          async () => bootstrapPlatformOwner({ email: 'not-an-email' }),
          /Invalid PLATFORM_OWNER_EMAIL/i
        );
      } finally {
        if (prevEnv !== undefined) process.env.PLATFORM_OWNER_EMAIL = prevEnv;
      }
    });

    it('Missing target user fails safely', async () => {
      await assert.rejects(
        async () => bootstrapPlatformOwner({ email: `does_not_exist_${Date.now()}@tarunaerp.com` }),
        /does not exist/i
      );
    });

    it('Inactive or suspended target account cannot be promoted', async () => {
      const suspEmail = `p1b_suspended_boot_${Date.now()}@tarunaerp.com`;
      const reg = await fetch(`${baseUrl}/api/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: suspEmail,
          password: testPassword,
          firstName: 'Suspended',
          lastName: 'Candidate',
        }),
      });
      assert.equal(reg.status, 201);
      const suspId = ((await reg.json()) as any).data.id;
      createdUserIds.push(suspId);

      await db
        .update(users)
        .set({ status: 'SUSPENDED', updatedAt: new Date() })
        .where(eq(users.id, suspId));

      await assert.rejects(
        async () => bootstrapPlatformOwner({ email: suspEmail }),
        /Only an ACTIVE account can be bootstrapped/i
      );

      const [checked] = await db.select().from(users).where(eq(users.id, suspId));
      assert.equal(checked.platformRole, 'USER');
      await db.delete(users).where(eq(users.id, suspId));
    });

    it('Concurrent bootstrap calls for two different users serialize safely and never create two Platform Owners', async () => {
      const ts = Date.now();
      const emailA = `p1b_conc_a_${ts}@tarunaerp.com`;
      const emailB = `p1b_conc_b_${ts}@tarunaerp.com`;

      const [regA, regB] = await Promise.all([
        fetch(`${baseUrl}/api/v1/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: emailA, password: testPassword, firstName: 'Conc', lastName: 'A' }),
        }),
        fetch(`${baseUrl}/api/v1/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: emailB, password: testPassword, firstName: 'Conc', lastName: 'B' }),
        }),
      ]);
      const idA = ((await regA.json()) as any).data.id;
      const idB = ((await regB.json()) as any).data.id;
      createdUserIds.push(idA, idB);

      try {
        const results = await Promise.allSettled([
          bootstrapPlatformOwner({ email: emailA }),
          bootstrapPlatformOwner({ email: emailB }),
        ]);

        const fulfilled = results.filter((r) => r.status === 'fulfilled');
        const rejected = results.filter((r) => r.status === 'rejected');
        assert.equal(fulfilled.length, 1);
        assert.equal(rejected.length, 1);
        assert.match((rejected[0] as PromiseRejectedResult).reason.message, /already configured as PLATFORM_OWNER/i);

        const concurrentRows = await db.select().from(users).where(inArray(users.id, [idA, idB]));
        const promotedCount = concurrentRows.filter((u) => u.platformRole === 'PLATFORM_OWNER').length;
        const userCount = concurrentRows.filter((u) => u.platformRole === 'USER').length;
        assert.equal(promotedCount, 1);
        assert.equal(userCount, 1);
      } finally {
        await db.delete(users).where(inArray(users.id, [idA, idB]));
      }
    });

    it('Bootstrap promotes first eligible user, is idempotent for same email, and rejects promoting a second user', async () => {
      const firstRun = await bootstrapPlatformOwner({ email: platformOwnerEmail });
      assert.equal(firstRun.promoted, true);
      assert.equal(firstRun.alreadyPlatformOwner, false);
      assert.equal(firstRun.platformRole, 'PLATFORM_OWNER');

      const secondRun = await bootstrapPlatformOwner({ email: platformOwnerEmail });
      assert.equal(secondRun.promoted, false);
      assert.equal(secondRun.alreadyPlatformOwner, true);
      assert.equal(secondRun.platformRole, 'PLATFORM_OWNER');

      // Attempting bootstrap for a second distinct user must reject and leave second account as USER
      await assert.rejects(
        async () => bootstrapPlatformOwner({ email: normalUserEmail }),
        /already configured as PLATFORM_OWNER/i
      );
      const [secondUserRow] = await db.select().from(users).where(eq(users.id, normalUserId));
      assert.equal(secondUserRow.platformRole, 'USER');
    });

    it('No public self-promotion HTTP endpoint exists', async () => {
      const publicRoutes = [
        `${baseUrl}/api/v1/auth/platform-role`,
        `${baseUrl}/api/v1/users/me/platform-role`,
      ];
      for (const url of publicRoutes) {
        const res = await fetch(url, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${normalUserToken}`,
          },
          body: JSON.stringify({ platformRole: 'PLATFORM_OWNER' }),
        });
        assert.equal(res.status, 404);
      }

      const adminPromoAttempt = await fetch(
        `${baseUrl}/api/v1/platform/admin/users/${normalUserId}/platform-role`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${normalUserToken}`,
          },
          body: JSON.stringify({ platformRole: 'PLATFORM_OWNER' }),
        }
      );
      assert.equal(adminPromoAttempt.status, 403);
    });
  });

  describe('3. Authentication, JWT & Session Lifecycle', () => {
    it('Login loads trusted platformRole from DB and embeds it in JWT', async () => {
      const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: platformOwnerEmail,
          password: testPassword,
        }),
      });
      assert.equal(res.status, 200);
      const json = (await res.json()) as any;
      assert.equal(json.data.user.platformRole, 'PLATFORM_OWNER');
      assert.equal(json.data.user.role, 'PLATFORM_OWNER');

      platformOwnerToken = json.data.accessToken;
      const cookieVal = extractCookieValue(res, 'refreshToken');
      assert.ok(cookieVal);
      platformOwnerRefreshCookie = cookieVal;

      const decoded = verifyAccessToken(platformOwnerToken);
      assert.equal(decoded.platformRole, 'PLATFORM_OWNER');
    });

    it('Refresh rotation reloads current trusted platformRole from DB', async () => {
      const refreshRes = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: {
          Cookie: `refreshToken=${platformOwnerRefreshCookie}`,
        },
      });
      assert.equal(refreshRes.status, 200);
      const json = (await refreshRes.json()) as any;
      assert.equal(json.data.user.platformRole, 'PLATFORM_OWNER');
      platformOwnerToken = json.data.accessToken;

      const rotatedCookie = extractCookieValue(refreshRes, 'refreshToken');
      assert.ok(rotatedCookie);
      assert.notEqual(rotatedCookie, platformOwnerRefreshCookie);
      platformOwnerRefreshCookie = rotatedCookie;
    });

    it('Backward-compatible generateAccessToken omits platformRole safely defaulting to USER', () => {
      const token = generateAccessToken({ id: normalUserId, email: normalUserEmail });
      const decoded = verifyAccessToken(token);
      assert.equal(decoded.platformRole, 'USER');
    });
  });

  describe('4. Platform Authorization & Tenant Boundary Separation', () => {
    it('Unauthenticated request to Platform Owner endpoint returns 401', async () => {
      const res = await fetch(`${baseUrl}/api/v1/platform/admin/overview`);
      assert.equal(res.status, 401);
    });

    it('Ordinary USER returns 403 even with client-supplied headers/body attempting escalation', async () => {
      const res = await fetch(`${baseUrl}/api/v1/platform/admin/overview`, {
        headers: {
          Authorization: `Bearer ${normalUserToken}`,
          'X-Platform-Role': 'PLATFORM_OWNER',
          'X-Organization-ID': orgId,
        },
      });
      assert.equal(res.status, 403);
    });

    it('Tenant Owner and Tenant Admin without PLATFORM_OWNER receive 403 on Platform Owner routes', async () => {
      const ownerRes = await fetch(`${baseUrl}/api/v1/platform/admin/organizations`, {
        headers: {
          Authorization: `Bearer ${tenantOwnerToken}`,
          'X-Organization-ID': orgId,
        },
      });
      assert.equal(ownerRes.status, 403);

      const adminRes = await fetch(`${baseUrl}/api/v1/platform/admin/modules`, {
        headers: {
          Authorization: `Bearer ${tenantAdminToken}`,
          'X-Organization-ID': orgId,
        },
      });
      assert.equal(adminRes.status, 403);
    });

    it('PLATFORM_OWNER accesses global endpoints without an active organization context', async () => {
      const overviewRes = await fetch(`${baseUrl}/api/v1/platform/admin/overview`, {
        headers: {
          Authorization: `Bearer ${platformOwnerToken}`,
        },
      });
      assert.equal(overviewRes.status, 200);
      const overviewJson = (await overviewRes.json()) as any;
      assert.ok(overviewJson.data.totalOrganizations >= 1);
      assert.ok(overviewJson.data.platformOwnersCount >= 1);

      const orgsRes = await fetch(`${baseUrl}/api/v1/platform/admin/organizations?limit=10`, {
        headers: {
          Authorization: `Bearer ${platformOwnerToken}`,
        },
      });
      assert.equal(orgsRes.status, 200);
      const orgsJson = (await orgsRes.json()) as any;
      assert.ok(Array.isArray(orgsJson.data));
      assert.ok(orgsJson.data.some((o: any) => o.id === orgId));

      const modulesRes = await fetch(`${baseUrl}/api/v1/platform/admin/modules`, {
        headers: {
          Authorization: `Bearer ${platformOwnerToken}`,
        },
      });
      assert.equal(modulesRes.status, 200);
    });

    it('Global admin routes (GET /users and PATCH /organizations/:id/status) enforce 401/403/200 boundaries', async () => {
      // Unauthenticated -> 401
      const unauthUsers = await fetch(`${baseUrl}/api/v1/platform/admin/users`);
      assert.equal(unauthUsers.status, 401);
      const unauthPatch = await fetch(`${baseUrl}/api/v1/platform/admin/organizations/${orgId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'SUSPENDED', reason: 'Unauthenticated probe' }),
      });
      assert.equal(unauthPatch.status, 401);

      // Ordinary USER, Tenant Owner, and Tenant Admin -> 403
      for (const [token, headersExtra] of [
        [normalUserToken, {}],
        [tenantOwnerToken, { 'X-Organization-ID': orgId }],
        [tenantAdminToken, { 'X-Organization-ID': orgId }],
      ] as Array<[string, Record<string, string>]>) {
        const usersForbidden = await fetch(`${baseUrl}/api/v1/platform/admin/users`, {
          headers: { Authorization: `Bearer ${token}`, ...headersExtra },
        });
        assert.equal(usersForbidden.status, 403);

        const patchForbidden = await fetch(`${baseUrl}/api/v1/platform/admin/organizations/${orgId}/status`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            ...headersExtra,
          },
          body: JSON.stringify({ status: 'SUSPENDED', reason: 'Unauthorized role probe' }),
        });
        assert.equal(patchForbidden.status, 403);
      }

      // PLATFORM_OWNER succeeds without X-Organization-ID
      const usersOk = await fetch(`${baseUrl}/api/v1/platform/admin/users?limit=10`, {
        headers: { Authorization: `Bearer ${platformOwnerToken}` },
      });
      assert.equal(usersOk.status, 200);
      const usersJson = (await usersOk.json()) as any;
      assert.ok(Array.isArray(usersJson.data));
      assert.equal(usersJson.data[0]?.passwordHash, undefined);

      // Status toggle on isolated test organization
      const suspendRes = await fetch(`${baseUrl}/api/v1/platform/admin/organizations/${orgId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${platformOwnerToken}`,
        },
        body: JSON.stringify({ status: 'SUSPENDED', reason: 'Phase 1B compliance check' }),
      });
      assert.equal(suspendRes.status, 200);
      assert.equal(((await suspendRes.json()) as any).data.status, 'SUSPENDED');

      // Restore org status to ACTIVE for subsequent tests
      const reactivateRes = await fetch(`${baseUrl}/api/v1/platform/admin/organizations/${orgId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${platformOwnerToken}`,
        },
        body: JSON.stringify({ status: 'ACTIVE', reason: 'Phase 1B check resolved' }),
      });
      assert.equal(reactivateRes.status, 200);
      assert.equal(((await reactivateRes.json()) as any).data.status, 'ACTIVE');

      // Unknown organization -> 404
      const unknownOrgPatch = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${crypto.randomUUID()}/status`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify({ status: 'SUSPENDED', reason: 'Unknown org verification' }),
        }
      );
      assert.equal(unknownOrgPatch.status, 404);
    });

    it('Tenant RBAC operations continue working independently for Tenant Owner', async () => {
      const tenantRolesRes = await fetch(`${baseUrl}/api/v1/roles`, {
        headers: {
          Authorization: `Bearer ${tenantOwnerToken}`,
          'X-Organization-ID': orgId,
        },
      });
      assert.equal(tenantRolesRes.status, 200);

      const tenantModulesRes = await fetch(`${baseUrl}/api/v1/platform/modules`, {
        headers: {
          Authorization: `Bearer ${tenantOwnerToken}`,
          'X-Organization-ID': orgId,
        },
      });
      assert.equal(tenantModulesRes.status, 200);
    });

    it('Demoting a PLATFORM_OWNER immediately rejects stale access tokens (403) and revokes refresh sessions (401)', async () => {
      const staleAccessToken = platformOwnerToken;
      const staleRefreshCookie = platformOwnerRefreshCookie;

      // Demote via trusted server helper
      const demotedUser = await authService.updatePlatformRole(platformOwnerId, 'USER');
      assert.equal(demotedUser.platformRole, 'USER');

      // 1. Existing unexpired access token must immediately fail with 403 (zero stale window)
      const adminCall = await fetch(`${baseUrl}/api/v1/platform/admin/overview`, {
        headers: {
          Authorization: `Bearer ${staleAccessToken}`,
        },
      });
      assert.equal(adminCall.status, 403);

      // 2. /auth/me reflects DB demotion immediately
      const meCall = await fetch(`${baseUrl}/api/v1/auth/me`, {
        headers: {
          Authorization: `Bearer ${staleAccessToken}`,
        },
      });
      assert.equal(meCall.status, 200);
      const meJson = (await meCall.json()) as any;
      assert.equal(meJson.data.platformRole, 'USER');

      // 3. Previously active refresh session was revoked on demotion
      const refreshAfterDemotion = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: {
          Cookie: `refreshToken=${staleRefreshCookie}`,
        },
      });
      assert.equal(refreshAfterDemotion.status, 401);
    });

    it('Direct DB demotion, suspended account, and deleted user never retain or restore PLATFORM_OWNER privileges', async () => {
      // A) Direct DB demotion without session revocation: /auth/refresh must return USER (never restore PLATFORM_OWNER)
      await db
        .update(users)
        .set({ platformRole: 'PLATFORM_OWNER', updatedAt: new Date() })
        .where(eq(users.id, platformOwnerId));

      const freshLogin = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: platformOwnerEmail, password: testPassword }),
      });
      assert.equal(freshLogin.status, 200);
      const freshAccessToken = ((await freshLogin.json()) as any).data.accessToken;
      const liveCookie = extractCookieValue(freshLogin, 'refreshToken');
      assert.ok(liveCookie);

      // Simulate out-of-band direct SQL demotion
      await db
        .update(users)
        .set({ platformRole: 'USER', updatedAt: new Date() })
        .where(eq(users.id, platformOwnerId));

      // Existing access token blocked immediately with 403
      const blockedAdmin = await fetch(`${baseUrl}/api/v1/platform/admin/overview`, {
        headers: { Authorization: `Bearer ${freshAccessToken}` },
      });
      assert.equal(blockedAdmin.status, 403);

      // /auth/refresh reloads DB USER role and downgrades minted JWT
      const downgradeRefresh = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { Cookie: `refreshToken=${liveCookie}` },
      });
      assert.equal(downgradeRefresh.status, 200);
      const downgradedJson = (await downgradeRefresh.json()) as any;
      assert.equal(downgradedJson.data.user.platformRole, 'USER');
      assert.equal(verifyAccessToken(downgradedJson.data.accessToken).platformRole, 'USER');

      // B) Suspended Platform Owner with valid token receives 401 immediately
      await db
        .update(users)
        .set({ platformRole: 'PLATFORM_OWNER', status: 'ACTIVE', updatedAt: new Date() })
        .where(eq(users.id, platformOwnerId));
      const suspLogin = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: platformOwnerEmail, password: testPassword }),
      });
      const validTokenBeforeSusp = ((await suspLogin.json()) as any).data.accessToken;

      await db
        .update(users)
        .set({ status: 'SUSPENDED', updatedAt: new Date() })
        .where(eq(users.id, platformOwnerId));
      const suspendedRes = await fetch(`${baseUrl}/api/v1/platform/admin/overview`, {
        headers: { Authorization: `Bearer ${validTokenBeforeSusp}` },
      });
      assert.equal(suspendedRes.status, 401);

      // Restore platformOwnerId back to USER/ACTIVE cleanly
      await db
        .update(users)
        .set({ platformRole: 'USER', status: 'ACTIVE', updatedAt: new Date() })
        .where(eq(users.id, platformOwnerId));

      // C) Deleted Platform Owner user with prior valid token receives 401 immediately
      const delEmail = `p1b_deleted_${Date.now()}@tarunaerp.com`;
      const delReg = await fetch(`${baseUrl}/api/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: delEmail, password: testPassword, firstName: 'Del', lastName: 'User' }),
      });
      const delId = ((await delReg.json()) as any).data.id;
      await bootstrapPlatformOwner({ email: delEmail });

      const delLogin = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: delEmail, password: testPassword }),
      });
      const delToken = ((await delLogin.json()) as any).data.accessToken;

      await db.delete(users).where(eq(users.id, delId));
      const deletedRes = await fetch(`${baseUrl}/api/v1/platform/admin/overview`, {
        headers: { Authorization: `Bearer ${delToken}` },
      });
      assert.equal(deletedRes.status, 401);
    });
  });

  describe('5. Frontend Platform Owner Route Guards & Session Separation', () => {
    it('evaluatePlatformRoleAccess fails closed when loading, unauthenticated, USER, or invalid', () => {
      assert.equal(
        evaluatePlatformRoleAccess({
          status: 'loading',
          isAuthenticated: true,
          platformRole: 'PLATFORM_OWNER',
          allowedRoles: ['PLATFORM_OWNER'],
        }),
        'loading'
      );

      assert.equal(
        evaluatePlatformRoleAccess({
          status: 'unauthenticated',
          isAuthenticated: false,
          platformRole: 'PLATFORM_OWNER',
          allowedRoles: ['PLATFORM_OWNER'],
        }),
        'denied'
      );

      assert.equal(
        evaluatePlatformRoleAccess({
          status: 'authenticated',
          isAuthenticated: true,
          platformRole: 'USER',
          allowedRoles: ['PLATFORM_OWNER'],
        }),
        'denied'
      );

      assert.equal(
        evaluatePlatformRoleAccess({
          status: 'authenticated',
          isAuthenticated: true,
          platformRole: undefined,
          allowedRoles: ['PLATFORM_OWNER'],
        }),
        'denied'
      );

      assert.equal(
        evaluatePlatformRoleAccess({
          status: 'authenticated',
          isAuthenticated: true,
          platformRole: 'PLATFORM_OWNER',
          allowedRoles: ['PLATFORM_OWNER'],
        }),
        'authorized'
      );
    });

    it('Platform routes, guard component, and Sidebar strictly separate isPlatformOwner from tenant isOwner', () => {
      const guardSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/components/common/RequirePlatformRole.tsx'),
        'utf8'
      );
      const routesSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/features/platform/routes.tsx'),
        'utf8'
      );
      const sidebarSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/components/layout/Sidebar.tsx'),
        'utf8'
      );

      assert.ok(!guardSrc.includes('usePermissions'));
      assert.ok(guardSrc.includes('useAuth'));
      assert.ok(routesSrc.includes('<PlatformOwnerRouteGuard>'));
      assert.ok(sidebarSrc.includes('isPlatformOwner'));
    });
  });
});
