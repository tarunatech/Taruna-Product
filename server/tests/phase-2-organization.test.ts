import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'http';
import { createApp } from '../src/app';
import { StandardErrorCode } from '../src/platform/contracts/api/api.types';

describe('Phase 2 — Organization Context & Multi-Tenancy Tests', () => {
  let server: Server;
  let baseUrl: string;

  // Test Users
  let userAToken: string;
  let userAId: string;
  let userBToken: string;
  let userBId: string;

  let orgAId: string;
  let orgBId: string;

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

    // Create User A
    const userAEmail = `org_user_a_${Date.now()}@tarunaerp.com`;
    const regARes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: userAEmail,
        password: 'Password123!',
        firstName: 'Alice',
        lastName: 'OrgA',
      }),
    });
    const regAJson = (await regARes.json()) as any;
    userAId = regAJson.data.id;

    const loginARes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: userAEmail, password: 'Password123!' }),
    });
    const loginAJson = (await loginARes.json()) as any;
    userAToken = loginAJson.data.accessToken;

    // Create User B
    const userBEmail = `org_user_b_${Date.now()}@tarunaerp.com`;
    const regBRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: userBEmail,
        password: 'Password123!',
        firstName: 'Bob',
        lastName: 'OrgB',
      }),
    });
    const regBJson = (await regBRes.json()) as any;
    userBId = regBJson.data.id;

    const loginBRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: userBEmail, password: 'Password123!' }),
    });
    const loginBJson = (await loginBRes.json()) as any;
    userBToken = loginBJson.data.accessToken;
  });

  after(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  describe('Organization Creation & Atomic Membership', () => {
    it('POST /api/v1/organizations should create organization and creator membership atomically', async () => {
      const res = await fetch(`${baseUrl}/api/v1/organizations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userAToken}`,
        },
        body: JSON.stringify({
          name: 'Acme Global Corp',
          currency: 'USD',
          timezone: 'America/New_York',
        }),
      });

      assert.equal(res.status, 201);
      const json = (await res.json()) as any;
      assert.equal(json.success, true);
      assert.equal(json.data.name, 'Acme Global Corp');
      assert.ok(json.data.slug.includes('acme-global-corp'));
      assert.equal(json.data.status, 'ACTIVE');
      orgAId = json.data.id;
    });

    it('POST /api/v1/organizations should require authentication', async () => {
      const res = await fetch(`${baseUrl}/api/v1/organizations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Unauthenticated Org' }),
      });

      assert.equal(res.status, 401);
    });

    it('User B should create their own organization', async () => {
      const res = await fetch(`${baseUrl}/api/v1/organizations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userBToken}`,
        },
        body: JSON.stringify({
          name: 'Beta Industries',
          currency: 'EUR',
          timezone: 'Europe/London',
        }),
      });

      assert.equal(res.status, 201);
      const json = (await res.json()) as any;
      orgBId = json.data.id;
    });
  });

  describe('Organization Listing & Tenant Isolation', () => {
    it('GET /api/v1/organizations should return ONLY organizations where user has active membership', async () => {
      // User A requests organizations
      const resA = await fetch(`${baseUrl}/api/v1/organizations`, {
        headers: { Authorization: `Bearer ${userAToken}` },
      });

      assert.equal(resA.status, 200);
      const jsonA = (await resA.json()) as any;
      assert.equal(jsonA.success, true);
      assert.ok(Array.isArray(jsonA.data));
      assert.ok(jsonA.data.some((org: any) => org.id === orgAId));
      assert.ok(!jsonA.data.some((org: any) => org.id === orgBId), 'User A must not see User B organization');

      // User B requests organizations
      const resB = await fetch(`${baseUrl}/api/v1/organizations`, {
        headers: { Authorization: `Bearer ${userBToken}` },
      });

      assert.equal(resB.status, 200);
      const jsonB = (await resB.json()) as any;
      assert.ok(jsonB.data.some((org: any) => org.id === orgBId));
      assert.ok(!jsonB.data.some((org: any) => org.id === orgAId), 'User B must not see User A organization');
    });
  });

  describe('Organization Context Middleware (requireOrganization)', () => {
    it('GET /api/v1/organizations/current should succeed when user is a valid member and provides X-Organization-ID', async () => {
      const res = await fetch(`${baseUrl}/api/v1/organizations/current`, {
        headers: {
          Authorization: `Bearer ${userAToken}`,
          'X-Organization-ID': orgAId,
        },
      });

      assert.equal(res.status, 200);
      const json = (await res.json()) as any;
      assert.equal(json.success, true);
      assert.equal(json.data.context.organizationId, orgAId);
      assert.equal(json.data.context.userId, userAId);
      assert.equal(json.data.organization.id, orgAId);
    });

    it('GET /api/v1/organizations/current should reject request without X-Organization-ID with 400 Bad Request', async () => {
      const res = await fetch(`${baseUrl}/api/v1/organizations/current`, {
        headers: {
          Authorization: `Bearer ${userAToken}`,
        },
      });

      assert.equal(res.status, 400);
      const json = (await res.json()) as any;
      assert.equal(json.success, false);
      assert.equal(json.error.code, StandardErrorCode.BAD_REQUEST);
    });

    it('Tenant Isolation Rule: User A must be rejected with 403 Forbidden when attempting to set User B organization context', async () => {
      const res = await fetch(`${baseUrl}/api/v1/organizations/current`, {
        headers: {
          Authorization: `Bearer ${userAToken}`,
          'X-Organization-ID': orgBId, // Cross-tenant attempt!
        },
      });

      assert.equal(res.status, 403);
      const json = (await res.json()) as any;
      assert.equal(json.success, false);
      assert.equal(json.error.code, StandardErrorCode.FORBIDDEN);
      assert.ok(json.error.message.includes('not a member'));
    });

    it('Tenant Isolation Rule: Random non-existent organization ID must be rejected with 403 Forbidden', async () => {
      const randomOrgId = 'a0000000-0000-0000-0000-000000000000';
      const res = await fetch(`${baseUrl}/api/v1/organizations/current`, {
        headers: {
          Authorization: `Bearer ${userAToken}`,
          'X-Organization-ID': randomOrgId,
        },
      });

      assert.equal(res.status, 403);
    });
  });
});
