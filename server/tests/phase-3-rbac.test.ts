import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'http';
import { createApp } from '../src/app';
import { PermissionRegistry } from '../src/platform/rbac/permissionRegistry';
import { StandardErrorCode } from '../src/platform/contracts/api/api.types';

describe('Phase 3 — RBAC & Permission System Tests', () => {
  let server: Server;
  let baseUrl: string;

  // Test User A (Owner of Org A)
  let userAToken: string;
  let userAId: string;
  let orgAId: string;
  let memberAId: string;

  // Test User B (Staff in Org A, Owner of Org B)
  let userBToken: string;
  let userBId: string;
  let orgBId: string;
  let memberBInOrgAId: string;

  // Test User C (No roles in Org A initially)
  let userCToken: string;
  let userCId: string;

  let viewerRoleId: string;
  let editorRoleId: string;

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

    // 1. Create User A
    const userAEmail = `rbac_owner_a_${Date.now()}@tarunaerp.com`;
    const regARes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: userAEmail,
        password: 'Password123!',
        firstName: 'Alice',
        lastName: 'Owner',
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

    // 2. Create User B
    const userBEmail = `rbac_staff_b_${Date.now()}@tarunaerp.com`;
    const regBRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: userBEmail,
        password: 'Password123!',
        firstName: 'Bob',
        lastName: 'Staff',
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

    // 3. Create User C
    const userCEmail = `rbac_user_c_${Date.now()}@tarunaerp.com`;
    const regCRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: userCEmail,
        password: 'Password123!',
        firstName: 'Charlie',
        lastName: 'Guest',
      }),
    });
    const regCJson = (await regCRes.json()) as any;
    userCId = regCJson.data.id;

    const loginCRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: userCEmail, password: 'Password123!' }),
    });
    const loginCJson = (await loginCRes.json()) as any;
    userCToken = loginCJson.data.accessToken;
  });

  after(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  describe('1. Permission Catalog & Registry', () => {
    it('GET /api/v1/permissions should return platform permissions', async () => {
      // Need an organization context to list permissions
      const orgRes = await fetch(`${baseUrl}/api/v1/organizations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userAToken}`,
        },
        body: JSON.stringify({ name: 'Alpha Corp' }),
      });
      const orgJson = (await orgRes.json()) as any;
      orgAId = orgJson.data.id;

      const res = await fetch(`${baseUrl}/api/v1/permissions`, {
        headers: {
          Authorization: `Bearer ${userAToken}`,
          'X-Organization-ID': orgAId,
        },
      });

      assert.equal(res.status, 200);
      const json = (await res.json()) as any;
      assert.equal(json.success, true);
      assert.ok(Array.isArray(json.data));
      assert.ok(json.data.some((p: any) => p.key === 'platform.role.view'));
      assert.ok(json.data.some((p: any) => p.key === 'platform.role.create'));
      assert.ok(json.data.some((p: any) => p.key === 'platform.member.assign_role'));
    });

    it('should register domain permissions dynamically through PermissionRegistry', () => {
      PermissionRegistry.register([
        {
          key: 'sales.order.create',
          name: 'Create Sales Order',
          description: 'Allows creating sales orders',
          group: 'Sales Orders',
          module: 'sales',
        },
      ]);

      assert.equal(PermissionRegistry.has('sales.order.create'), true);
      const registered = PermissionRegistry.getRegistered();
      assert.ok(registered.some((p) => p.key === 'sales.order.create'));
    });
  });

  describe('2. Organization System Roles Provisioning', () => {
    it('Creating organization should provision Owner, Admin, and Member roles and assign Owner to creator', async () => {
      const res = await fetch(`${baseUrl}/api/v1/roles`, {
        headers: {
          Authorization: `Bearer ${userAToken}`,
          'X-Organization-ID': orgAId,
        },
      });

      assert.equal(res.status, 200);
      const json = (await res.json()) as any;
      assert.equal(json.success, true);

      const roles = json.data;
      assert.ok(roles.some((r: any) => r.slug === 'owner' && r.isSystem === true));
      assert.ok(roles.some((r: any) => r.slug === 'admin' && r.isSystem === true));
      assert.ok(roles.some((r: any) => r.slug === 'member' && r.isSystem === true));

      // Owner role should have permissions attached
      const ownerRole = roles.find((r: any) => r.slug === 'owner');
      assert.ok(ownerRole.permissions.length > 0);
      assert.ok(ownerRole.permissions.includes('platform.role.view'));
    });

    it('GET /api/v1/me/permissions should return all permissions for Owner', async () => {
      const res = await fetch(`${baseUrl}/api/v1/me/permissions`, {
        headers: {
          Authorization: `Bearer ${userAToken}`,
          'X-Organization-ID': orgAId,
        },
      });

      assert.equal(res.status, 200);
      const json = (await res.json()) as any;
      assert.equal(json.success, true);
      assert.ok(json.data.roles.includes('Owner'));
      assert.ok(json.data.permissions.includes('platform.role.create'));
    });
  });

  describe('3. Custom Role Management', () => {
    let customRoleId: string;

    it('POST /api/v1/roles should create custom role with assigned permissions', async () => {
      const res = await fetch(`${baseUrl}/api/v1/roles`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userAToken}`,
          'X-Organization-ID': orgAId,
        },
        body: JSON.stringify({
          name: 'Auditor',
          description: 'Read-only role for auditors',
          permissions: ['platform.role.view', 'platform.member.view'],
        }),
      });

      assert.equal(res.status, 201);
      const json = (await res.json()) as any;
      assert.equal(json.success, true);
      assert.equal(json.data.name, 'Auditor');
      assert.equal(json.data.slug, 'auditor');
      assert.equal(json.data.isSystem, false);
      assert.deepEqual(json.data.permissions.sort(), [
        'platform.member.view',
        'platform.role.view',
      ]);

      customRoleId = json.data.id;
    });

    it('POST /api/v1/roles should reject duplicate slug in same organization', async () => {
      const res = await fetch(`${baseUrl}/api/v1/roles`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userAToken}`,
          'X-Organization-ID': orgAId,
        },
        body: JSON.stringify({
          name: 'Auditor',
          slug: 'auditor',
        }),
      });

      assert.equal(res.status, 409);
    });

    it('PATCH /api/v1/roles/:id should update custom role details', async () => {
      const res = await fetch(`${baseUrl}/api/v1/roles/${customRoleId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userAToken}`,
          'X-Organization-ID': orgAId,
        },
        body: JSON.stringify({
          name: 'Senior Auditor',
          description: 'Updated auditor description',
        }),
      });

      assert.equal(res.status, 200);
      const json = (await res.json()) as any;
      assert.equal(json.data.name, 'Senior Auditor');
      assert.equal(json.data.description, 'Updated auditor description');
    });

    it('PUT /api/v1/roles/:id/permissions should replace role permissions', async () => {
      const res = await fetch(`${baseUrl}/api/v1/roles/${customRoleId}/permissions`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userAToken}`,
          'X-Organization-ID': orgAId,
        },
        body: JSON.stringify({
          permissions: ['platform.role.view'],
        }),
      });

      assert.equal(res.status, 200);
      const json = (await res.json()) as any;
      assert.deepEqual(json.data.permissions, ['platform.role.view']);
    });

    it('PUT /api/v1/roles/:id/permissions should reject invalid permission keys with 400', async () => {
      const res = await fetch(`${baseUrl}/api/v1/roles/${customRoleId}/permissions`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userAToken}`,
          'X-Organization-ID': orgAId,
        },
        body: JSON.stringify({
          permissions: ['invalid.nonexistent.permission'],
        }),
      });

      assert.equal(res.status, 400);
    });

    it('DELETE /api/v1/roles/:id should prevent deleting system roles', async () => {
      // Find Owner role ID
      const rolesRes = await fetch(`${baseUrl}/api/v1/roles`, {
        headers: {
          Authorization: `Bearer ${userAToken}`,
          'X-Organization-ID': orgAId,
        },
      });
      const rolesJson = (await rolesRes.json()) as any;
      const ownerRole = rolesJson.data.find((r: any) => r.slug === 'owner');

      const res = await fetch(`${baseUrl}/api/v1/roles/${ownerRole.id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${userAToken}`,
          'X-Organization-ID': orgAId,
        },
      });

      assert.equal(res.status, 400);
      const json = (await res.json()) as any;
      assert.ok(json.error.message.includes('System roles'));
    });

    it('DELETE /api/v1/roles/:id should delete unassigned custom role', async () => {
      const res = await fetch(`${baseUrl}/api/v1/roles/${customRoleId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${userAToken}`,
          'X-Organization-ID': orgAId,
        },
      });

      assert.equal(res.status, 200);
    });
  });

  describe('4. Member Role Assignment & Multi-Role Union', () => {
    before(async () => {
      // Create User B's membership in Org A via database/service directly
      const { OrganizationRepository } = await import(
        '../src/modules/organization/repositories/organization.repository'
      );
      const { organizationMemberships } = await import('../src/database/schema/organization/memberships');
      const { db } = await import('../src/database/db');

      const [memberB] = await db
        .insert(organizationMemberships)
        .values({
          organizationId: orgAId,
          userId: userBId,
          status: 'ACTIVE',
        })
        .returning();
      memberBInOrgAId = memberB.id;

      // Create Viewer and Editor custom roles in Org A
      const vRes = await fetch(`${baseUrl}/api/v1/roles`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userAToken}`,
          'X-Organization-ID': orgAId,
        },
        body: JSON.stringify({
          name: 'Viewer',
          permissions: ['platform.role.view'],
        }),
      });
      const vJson = (await vRes.json()) as any;
      viewerRoleId = vJson.data.id;

      const eRes = await fetch(`${baseUrl}/api/v1/roles`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userAToken}`,
          'X-Organization-ID': orgAId,
        },
        body: JSON.stringify({
          name: 'Role Creator',
          permissions: ['platform.role.create'],
        }),
      });
      const eJson = (await eRes.json()) as any;
      editorRoleId = eJson.data.id;
    });

    it('GET /api/v1/members should list organization members', async () => {
      const res = await fetch(`${baseUrl}/api/v1/members`, {
        headers: {
          Authorization: `Bearer ${userAToken}`,
          'X-Organization-ID': orgAId,
        },
      });

      assert.equal(res.status, 200);
      const json = (await res.json()) as any;
      assert.equal(json.success, true);
      assert.ok(json.data.length >= 2);
    });

    it('POST /api/v1/members/:id/roles should assign Viewer role to Member B', async () => {
      const res = await fetch(`${baseUrl}/api/v1/members/${memberBInOrgAId}/roles`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userAToken}`,
          'X-Organization-ID': orgAId,
        },
        body: JSON.stringify({ roleId: viewerRoleId }),
      });

      assert.equal(res.status, 200);
      const json = (await res.json()) as any;
      assert.ok(json.data.roles.some((r: any) => r.id === viewerRoleId));
    });

    it('User B should now only have platform.role.view permission', async () => {
      const res = await fetch(`${baseUrl}/api/v1/me/permissions`, {
        headers: {
          Authorization: `Bearer ${userBToken}`,
          'X-Organization-ID': orgAId,
        },
      });

      assert.equal(res.status, 200);
      const json = (await res.json()) as any;
      assert.deepEqual(json.data.permissions, ['platform.role.view']);
      assert.ok(!json.data.permissions.includes('platform.role.create'));
    });

    it('POST /api/v1/members/:id/roles should assign a second role (Role Creator) and compute UNION of permissions', async () => {
      // Assign second role
      await fetch(`${baseUrl}/api/v1/members/${memberBInOrgAId}/roles`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userAToken}`,
          'X-Organization-ID': orgAId,
        },
        body: JSON.stringify({ roleId: editorRoleId }),
      });

      // User B should now hold BOTH platform.role.view AND platform.role.create
      const res = await fetch(`${baseUrl}/api/v1/me/permissions`, {
        headers: {
          Authorization: `Bearer ${userBToken}`,
          'X-Organization-ID': orgAId,
        },
      });

      const json = (await res.json()) as any;
      assert.ok(json.data.permissions.includes('platform.role.view'));
      assert.ok(json.data.permissions.includes('platform.role.create'));
    });

    it('DELETE /api/v1/members/:id/roles/:roleId should remove a role', async () => {
      const res = await fetch(`${baseUrl}/api/v1/members/${memberBInOrgAId}/roles/${viewerRoleId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${userAToken}`,
          'X-Organization-ID': orgAId,
        },
      });

      assert.equal(res.status, 200);

      // Verify User B no longer has platform.role.view
      const permRes = await fetch(`${baseUrl}/api/v1/me/permissions`, {
        headers: {
          Authorization: `Bearer ${userBToken}`,
          'X-Organization-ID': orgAId,
        },
      });
      const permJson = (await permRes.json()) as any;
      assert.ok(!permJson.data.permissions.includes('platform.role.view'));
      assert.ok(permJson.data.permissions.includes('platform.role.create'));
    });
  });

  describe('5. Authorization Middleware (requirePermission) Enforcement', () => {
    it('User B with platform.role.create should succeed in creating a role', async () => {
      const res = await fetch(`${baseUrl}/api/v1/roles`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userBToken}`,
          'X-Organization-ID': orgAId,
        },
        body: JSON.stringify({ name: 'Allowed Role' }),
      });

      assert.equal(res.status, 201);
    });

    it('User B WITHOUT platform.member.assign_role should be blocked with 403 Forbidden', async () => {
      const res = await fetch(`${baseUrl}/api/v1/members/${memberBInOrgAId}/roles`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userBToken}`,
          'X-Organization-ID': orgAId,
        },
        body: JSON.stringify({ roleId: editorRoleId }),
      });

      assert.equal(res.status, 403);
      const json = (await res.json()) as any;
      assert.equal(json.error.code, StandardErrorCode.FORBIDDEN);
    });

    it('Unauthenticated request should return 401 Unauthorized', async () => {
      const res = await fetch(`${baseUrl}/api/v1/roles`, {
        headers: { 'X-Organization-ID': orgAId },
      });
      assert.equal(res.status, 401);
    });

    it('Request without X-Organization-ID should return 400 Bad Request', async () => {
      const res = await fetch(`${baseUrl}/api/v1/roles`, {
        headers: { Authorization: `Bearer ${userAToken}` },
      });
      assert.equal(res.status, 400);
    });
  });

  describe('6. Owner Protection Rule', () => {
    it('Cannot remove Owner role from the sole active owner in the organization', async () => {
      // Find Member A (Owner)
      const membersRes = await fetch(`${baseUrl}/api/v1/members`, {
        headers: {
          Authorization: `Bearer ${userAToken}`,
          'X-Organization-ID': orgAId,
        },
      });
      const membersJson = (await membersRes.json()) as any;
      const ownerMember = membersJson.data.find((m: any) => m.userId === userAId);
      const ownerRole = ownerMember.roles.find((r: any) => r.slug === 'owner');

      const res = await fetch(
        `${baseUrl}/api/v1/members/${ownerMember.id}/roles/${ownerRole.id}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${userAToken}`,
            'X-Organization-ID': orgAId,
          },
        }
      );

      assert.equal(res.status, 400);
      const json = (await res.json()) as any;
      assert.ok(json.error.message.includes('must have at least one active Owner'));
    });

    it('When a second owner is assigned, removing the first owner role succeeds safely', async () => {
      // Find Owner role ID
      const rolesRes = await fetch(`${baseUrl}/api/v1/roles`, {
        headers: {
          Authorization: `Bearer ${userAToken}`,
          'X-Organization-ID': orgAId,
        },
      });
      const rolesJson = (await rolesRes.json()) as any;
      const ownerRole = rolesJson.data.find((r: any) => r.slug === 'owner');

      // Assign Owner role to User B
      await fetch(`${baseUrl}/api/v1/members/${memberBInOrgAId}/roles`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userAToken}`,
          'X-Organization-ID': orgAId,
        },
        body: JSON.stringify({ roleId: ownerRole.id }),
      });

      // Now removing Owner role from User A succeeds (User B remains owner)
      const membersRes = await fetch(`${baseUrl}/api/v1/members`, {
        headers: {
          Authorization: `Bearer ${userAToken}`,
          'X-Organization-ID': orgAId,
        },
      });
      const membersJson = (await membersRes.json()) as any;
      const ownerMemberA = membersJson.data.find((m: any) => m.userId === userAId);

      const res = await fetch(
        `${baseUrl}/api/v1/members/${ownerMemberA.id}/roles/${ownerRole.id}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${userBToken}`,
            'X-Organization-ID': orgAId,
          },
        }
      );

      assert.equal(res.status, 200);
    });
  });

  describe('7. Multi-Tenant Role Isolation', () => {
    let orgBRoleId: string;

    before(async () => {
      // User B creates Org B
      const orgBRes = await fetch(`${baseUrl}/api/v1/organizations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userBToken}`,
        },
        body: JSON.stringify({ name: 'Beta Global Corp' }),
      });
      const orgBJson = (await orgBRes.json()) as any;
      orgBId = orgBJson.data.id;

      // User B creates a role in Org B
      const roleBRes = await fetch(`${baseUrl}/api/v1/roles`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userBToken}`,
          'X-Organization-ID': orgBId,
        },
        body: JSON.stringify({ name: 'Org B Secret Role' }),
      });
      const roleBJson = (await roleBRes.json()) as any;
      orgBRoleId = roleBJson.data.id;
    });

    it('User in Org A context cannot access Org B role (returns 404 Not Found)', async () => {
      const res = await fetch(`${baseUrl}/api/v1/roles/${orgBRoleId}`, {
        headers: {
          Authorization: `Bearer ${userBToken}`,
          'X-Organization-ID': orgAId,
        },
      });

      assert.equal(res.status, 404);
    });

    it('User A (non-member) attempting to operate in Org B context is blocked with 403 Forbidden', async () => {
      const res = await fetch(`${baseUrl}/api/v1/roles`, {
        headers: {
          Authorization: `Bearer ${userAToken}`,
          'X-Organization-ID': orgBId,
        },
      });

      assert.equal(res.status, 403);
    });

    it('Cross-Tenant Role Assignment is rejected with 400 Bad Request', async () => {
      // Attempting to assign Org B role to Member in Org A
      const res = await fetch(`${baseUrl}/api/v1/members/${memberBInOrgAId}/roles`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userBToken}`,
          'X-Organization-ID': orgAId,
        },
        body: JSON.stringify({ roleId: orgBRoleId }), // Cross-tenant role!
      });

      assert.equal(res.status, 400);
      const json = (await res.json()) as any;
      assert.ok(json.error.message.includes('does not belong to this organization'));
    });
  });
});
