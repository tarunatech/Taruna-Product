import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'http';
import fs from 'node:fs';
import path from 'node:path';
import { eq, and } from 'drizzle-orm';
import { createApp } from '../src/app';
import { db } from '../src/database/db';
import {
  organizationMemberships,
  roles,
  permissions,
  organizationMembershipRoles,
  features,
} from '../src/database/schema';
import { PermissionRegistry } from '../src/platform/rbac/permissionRegistry';
import { StandardErrorCode } from '../src/platform/contracts/api/api.types';
import { seedDatabase } from '../src/database/seed';
import { reconcileHistoricalMemberPermissions } from '../src/database/reconcile-member-permissions';
import {
  filterNavItemsByPermission,
  CRM_NAV_PERMISSIONS,
} from '../../client/src/components/layout/sidebarNav';

describe('Phase 1A — RBAC Foundation Cleanup & Security Hardening Tests', () => {
  let server: Server;
  let baseUrl: string;

  let ownerToken: string;
  let ownerId: string;
  let orgAId: string;

  let adminToken: string;
  let adminUserId: string;
  let adminMembershipId: string;

  let memberToken: string;
  let memberUserId: string;
  let memberMembershipId: string;

  let spoofToken: string;
  let spoofUserId: string;
  let spoofMembershipId: string;

  let orgBId: string;

  let ownerRoleId: string;
  let adminRoleId: string;
  let memberRoleId: string;

  async function registerAndLogin(email: string, firstName: string, lastName: string) {
    const password = 'Password123!';
    const regRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, firstName, lastName }),
    });
    assert.equal(regRes.status, 201);
    const regJson = (await regRes.json()) as any;

    const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    assert.equal(loginRes.status, 200);
    const loginJson = (await loginRes.json()) as any;

    return {
      userId: regJson.data.id as string,
      token: loginJson.data.accessToken as string,
    };
  }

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

    const suffix = Date.now();
    const ownerAuth = await registerAndLogin(`p1a_owner_${suffix}@tarunaerp.com`, 'Org', 'Owner');
    ownerId = ownerAuth.userId;
    ownerToken = ownerAuth.token;

    const adminAuth = await registerAndLogin(`p1a_admin_${suffix}@tarunaerp.com`, 'Org', 'Admin');
    adminUserId = adminAuth.userId;
    adminToken = adminAuth.token;

    const memberAuth = await registerAndLogin(`p1a_member_${suffix}@tarunaerp.com`, 'Org', 'Member');
    memberUserId = memberAuth.userId;
    memberToken = memberAuth.token;

    const spoofAuth = await registerAndLogin(`p1a_spoof_${suffix}@tarunaerp.com`, 'Spoof', 'User');
    spoofUserId = spoofAuth.userId;
    spoofToken = spoofAuth.token;

    // Create Org A (ownerAuth becomes Owner)
    const orgARes = await fetch(`${baseUrl}/api/v1/organizations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({ name: `Phase1A OrgA ${suffix}` }),
    });
    assert.equal(orgARes.status, 201);
    orgAId = ((await orgARes.json()) as any).data.id;

    // Create Org B (spoofAuth becomes Owner of Org B ONLY)
    const orgBRes = await fetch(`${baseUrl}/api/v1/organizations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${spoofToken}`,
      },
      body: JSON.stringify({ name: `Phase1A OrgB ${suffix}` }),
    });
    assert.equal(orgBRes.status, 201);
    orgBId = ((await orgBRes.json()) as any).data.id;

    // Fetch system role IDs for Org A
    const rolesRes = await fetch(`${baseUrl}/api/v1/roles`, {
      headers: { Authorization: `Bearer ${ownerToken}`, 'X-Organization-ID': orgAId },
    });
    const orgARoles = ((await rolesRes.json()) as any).data as any[];
    ownerRoleId = orgARoles.find((r) => r.slug === 'owner').id;
    adminRoleId = orgARoles.find((r) => r.slug === 'admin').id;
    memberRoleId = orgARoles.find((r) => r.slug === 'member').id;

    // Add Admin, Member, and Spoof user memberships into Org A
    const [mAdmin] = await db
      .insert(organizationMemberships)
      .values({ organizationId: orgAId, userId: adminUserId, status: 'ACTIVE' })
      .returning();
    adminMembershipId = mAdmin.id;

    const [mMember] = await db
      .insert(organizationMemberships)
      .values({ organizationId: orgAId, userId: memberUserId, status: 'ACTIVE' })
      .returning();
    memberMembershipId = mMember.id;

    const [mSpoof] = await db
      .insert(organizationMemberships)
      .values({ organizationId: orgAId, userId: spoofUserId, status: 'ACTIVE' })
      .returning();
    spoofMembershipId = mSpoof.id;

    // Assign Admin role to adminUser, Member role to memberUser
    const assignAdminRes = await fetch(`${baseUrl}/api/v1/members/${adminMembershipId}/roles`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
        'X-Organization-ID': orgAId,
      },
      body: JSON.stringify({ roleId: adminRoleId }),
    });
    assert.equal(assignAdminRes.status, 200);

    const assignMemberRes = await fetch(`${baseUrl}/api/v1/members/${memberMembershipId}/roles`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
        'X-Organization-ID': orgAId,
      },
      body: JSON.stringify({ roleId: memberRoleId }),
    });
    assert.equal(assignMemberRes.status, 200);
  });

  after(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  describe('1. Owner Security (Slug Identification & Isolation)', () => {
    it('Actual system Owner (slug === "owner") receives Owner privileges', async () => {
      const res = await fetch(`${baseUrl}/api/v1/roles`, {
        headers: {
          Authorization: `Bearer ${ownerToken}`,
          'X-Organization-ID': orgAId,
        },
      });
      assert.equal(res.status, 200);
    });

    it('Custom role named "Owner" (non-owner slug) cannot bypass RBAC', async () => {
      // Create a custom role with name "Owner" and an explicit non-owner slug, with minimal permission
      const createRes = await fetch(`${baseUrl}/api/v1/roles`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
          'X-Organization-ID': orgAId,
        },
        body: JSON.stringify({
          name: 'Owner',
          slug: 'custom-owner-spoof',
          permissions: ['platform.organization.view'],
        }),
      });
      assert.equal(createRes.status, 201);
      const spoofRoleId = ((await createRes.json()) as any).data.id;

      // Assign custom "Owner"-named role to spoofUser in Org A
      const assignRes = await fetch(`${baseUrl}/api/v1/members/${spoofMembershipId}/roles`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
          'X-Organization-ID': orgAId,
        },
        body: JSON.stringify({ roleId: spoofRoleId }),
      });
      assert.equal(assignRes.status, 200);

      // Spoof user (who is ALSO real Owner of Org B!) must still be blocked from role/audit/HR in Org A
      const rolesAttempt = await fetch(`${baseUrl}/api/v1/roles`, {
        headers: {
          Authorization: `Bearer ${spoofToken}`,
          'X-Organization-ID': orgAId,
        },
      });
      assert.equal(rolesAttempt.status, 403);

      const salesCreateAttempt = await fetch(`${baseUrl}/api/v1/sales/customers`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${spoofToken}`,
          'X-Organization-ID': orgAId,
        },
        body: JSON.stringify({
          customerCode: `SPOOF-${Date.now()}`,
          name: 'Blocked Customer',
          email: `spoof-${Date.now()}@example.com`,
        }),
      });
      assert.equal(salesCreateAttempt.status, 403);
    });

    it('Owner role from Org B cannot grant Owner privileges in Org A', async () => {
      const res = await fetch(`${baseUrl}/api/v1/platform/audit-logs`, {
        headers: {
          Authorization: `Bearer ${spoofToken}`,
          'X-Organization-ID': orgAId,
        },
      });
      assert.equal(res.status, 403);
    });

    it('Owner system role permissions cannot be stripped through normal APIs', async () => {
      const res = await fetch(`${baseUrl}/api/v1/roles/${ownerRoleId}/permissions`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
          'X-Organization-ID': orgAId,
        },
        body: JSON.stringify({ permissions: [] }),
      });

      assert.equal(res.status, 403);
      const json = (await res.json()) as any;
      assert.equal(json.error.code, StandardErrorCode.FORBIDDEN);
    });
  });

  describe('2. Admin Security & Legitimate Operations', () => {
    it('Admin cannot assign Owner role to themselves or another member', async () => {
      const selfAssignRes = await fetch(`${baseUrl}/api/v1/members/${adminMembershipId}/roles`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
          'X-Organization-ID': orgAId,
        },
        body: JSON.stringify({ roleId: ownerRoleId }),
      });
      assert.equal(selfAssignRes.status, 403);

      const otherAssignRes = await fetch(`${baseUrl}/api/v1/members/${memberMembershipId}/roles`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
          'X-Organization-ID': orgAId,
        },
        body: JSON.stringify({ roleId: ownerRoleId }),
      });
      assert.equal(otherAssignRes.status, 403);
    });

    it('Admin cannot modify protected Owner or system role permissions', async () => {
      const ownerPermRes = await fetch(`${baseUrl}/api/v1/roles/${ownerRoleId}/permissions`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
          'X-Organization-ID': orgAId,
        },
        body: JSON.stringify({ permissions: ['platform.role.view'] }),
      });
      assert.equal(ownerPermRes.status, 403);

      const memberPermRes = await fetch(`${baseUrl}/api/v1/roles/${memberRoleId}/permissions`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
          'X-Organization-ID': orgAId,
        },
        body: JSON.stringify({ permissions: ['platform.role.assign'] }),
      });
      assert.equal(memberPermRes.status, 403);
    });

    it('Existing authorized Admin operations still work (custom roles + operational endpoints)', async () => {
      const createCustomRes = await fetch(`${baseUrl}/api/v1/roles`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
          'X-Organization-ID': orgAId,
        },
        body: JSON.stringify({
          name: 'Sales Coordinator',
          permissions: ['sales.customer.view', 'sales.customer.create'],
        }),
      });
      assert.equal(createCustomRes.status, 201);
      const customRoleId = ((await createCustomRes.json()) as any).data.id;

      const assignCustomRes = await fetch(`${baseUrl}/api/v1/members/${memberMembershipId}/roles`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
          'X-Organization-ID': orgAId,
        },
        body: JSON.stringify({ roleId: customRoleId }),
      });
      assert.equal(assignCustomRes.status, 200);

      // Cleanup assigned custom role so Member tests below test clean Member permissions
      const removeCustomRes = await fetch(
        `${baseUrl}/api/v1/members/${memberMembershipId}/roles/${customRoleId}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${adminToken}`,
            'X-Organization-ID': orgAId,
          },
        }
      );
      assert.equal(removeCustomRes.status, 200);
    });
  });

  describe('3. Member Least-Privilege Security', () => {
    it('Member retains its existing system-role identity', async () => {
      const rolesRes = await fetch(`${baseUrl}/api/v1/roles`, {
        headers: { Authorization: `Bearer ${ownerToken}`, 'X-Organization-ID': orgAId },
      });
      const orgARoles = ((await rolesRes.json()) as any).data as any[];
      const memberRole = orgARoles.find((r) => r.slug === 'member');
      assert.ok(memberRole);
      assert.equal(memberRole.isSystem, true);
    });

    it('Member cannot access HR employee/salary/expense, audit logs, or role administration', async () => {
      const hrEmployees = await fetch(`${baseUrl}/api/v1/hr/employees`, {
        headers: { Authorization: `Bearer ${memberToken}`, 'X-Organization-ID': orgAId },
      });
      assert.equal(hrEmployees.status, 403);

      const hrExpenses = await fetch(`${baseUrl}/api/v1/hr/expenses`, {
        headers: { Authorization: `Bearer ${memberToken}`, 'X-Organization-ID': orgAId },
      });
      assert.equal(hrExpenses.status, 403);

      const auditLogs = await fetch(`${baseUrl}/api/v1/platform/audit-logs`, {
        headers: { Authorization: `Bearer ${memberToken}`, 'X-Organization-ID': orgAId },
      });
      assert.equal(auditLogs.status, 403);

      const roleAdmin = await fetch(`${baseUrl}/api/v1/roles`, {
        headers: { Authorization: `Bearer ${memberToken}`, 'X-Organization-ID': orgAId },
      });
      assert.equal(roleAdmin.status, 403);

      const purchaseSuppliers = await fetch(`${baseUrl}/api/v1/purchase/suppliers`, {
        headers: { Authorization: `Bearer ${memberToken}`, 'X-Organization-ID': orgAId },
      });
      assert.equal(purchaseSuppliers.status, 403);
    });

    it('Member retains intended basic workspace operational permissions', async () => {
      const mePermsRes = await fetch(`${baseUrl}/api/v1/me/permissions`, {
        headers: { Authorization: `Bearer ${memberToken}`, 'X-Organization-ID': orgAId },
      });
      assert.equal(mePermsRes.status, 200);
      const mePerms = ((await mePermsRes.json()) as any).data.permissions as string[];
      assert.ok(mePerms.includes('platform.organization.view'));
      assert.ok(mePerms.includes('platform.notification.view'));
      assert.ok(mePerms.includes('platform.activity.view'));

      const notifRes = await fetch(`${baseUrl}/api/v1/platform/notifications`, {
        headers: { Authorization: `Bearer ${memberToken}`, 'X-Organization-ID': orgAId },
      });
      assert.equal(notifRes.status, 200);
    });
  });

  describe('4. Permission Registration & Idempotent Sync', () => {
    it('CRM permissions are registered at startup and preserved across idempotent sync', async () => {
      assert.equal(PermissionRegistry.has('crm.leads.view'), true);
      assert.equal(PermissionRegistry.has('crm.dashboard.view'), true);
      assert.equal(PermissionRegistry.has('crm.opportunities.create'), true);

      await PermissionRegistry.syncToDatabase();
      const firstRows = await db.select().from(permissions);
      const crmRowBefore = firstRows.find((p) => p.key === 'crm.leads.view');
      assert.ok(crmRowBefore);

      await PermissionRegistry.syncToDatabase();
      const secondRows = await db.select().from(permissions);
      const crmRowAfter = secondRows.find((p) => p.key === 'crm.leads.view');

      assert.equal(secondRows.length, firstRows.length);
      assert.equal(crmRowAfter?.id, crmRowBefore?.id);
    });
  });

  describe('5. Idempotent Development Seeding', () => {
    it('Repeated seeding creates valid Owner and does not duplicate roles, permissions, or features', async () => {
      const firstRun = await seedDatabase();
      const rolesAfterFirst = await db
        .select()
        .from(roles)
        .where(eq(roles.organizationId, firstRun.organizationId));
      const featuresAfterFirst = await db.select().from(features);

      const secondRun = await seedDatabase();
      const rolesAfterSecond = await db
        .select()
        .from(roles)
        .where(eq(roles.organizationId, secondRun.organizationId));
      const featuresAfterSecond = await db.select().from(features);

      assert.equal(firstRun.organizationId, secondRun.organizationId);
      assert.equal(firstRun.ownerRoleId, secondRun.ownerRoleId);
      assert.equal(rolesAfterSecond.length, rolesAfterFirst.length);
      assert.equal(featuresAfterSecond.length, featuresAfterFirst.length);

      // Verify seeded organization has an active Owner membership assignment
      const ownerAssignments = await db
        .select()
        .from(organizationMembershipRoles)
        .where(
          and(
            eq(organizationMembershipRoles.membershipId, secondRun.membershipId),
            eq(organizationMembershipRoles.roleId, secondRun.ownerRoleId)
          )
        );
      assert.equal(ownerAssignments.length, 1);
    });
  });

  describe('6. Frontend RBAC Security Hygiene', () => {
    it('Empty or loading permission state fails closed for navigation items', () => {
      const sampleItems = [
        { label: 'Leads', permission: 'crm.leads.view' },
        { label: 'Sales Orders', permission: 'sales.order.view' },
        { label: 'No Perm Item' },
      ];

      // Loading state must return [] even if hasPermission returns true
      assert.deepEqual(
        filterNavItemsByPermission(sampleItems, {
          isLoading: true,
          hasPermission: () => true,
        }),
        []
      );

      // Empty permission state must fail closed and return []
      assert.deepEqual(
        filterNavItemsByPermission(sampleItems, {
          isLoading: false,
          hasPermission: () => false,
        }),
        []
      );

      // CRM navigation requires explicit crm.* permissions
      assert.ok(CRM_NAV_PERMISSIONS.includes('crm.dashboard.view'));
      assert.ok(CRM_NAV_PERMISSIONS.includes('crm.leads.view'));

      const visible = filterNavItemsByPermission(sampleItems, {
        isLoading: false,
        hasPermission: (key) => key === 'crm.leads.view',
      });
      assert.equal(visible.length, 1);
      assert.equal(visible[0].label, 'Leads');
    });

    it('Logout and password-change session reset clear active_org_id in frontend auth flow', () => {
      const useAuthSource = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/features/auth/hooks/useAuth.ts'),
        'utf8'
      );
      const apiClientSource = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/app/api/apiClient.ts'),
        'utf8'
      );

      assert.ok(useAuthSource.includes('setCurrentOrganizationId(null)'));
      assert.ok(apiClientSource.includes("localStorage.removeItem('active_org_id')"));
      assert.ok(apiClientSource.includes('setCurrentOrganizationId(null)'));
    });

    it('CRM, Sales, Platform, and Settings routes enforce RoutePermissionGuard and RolesPage checks isOwner', () => {
      const crmRoutesSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/features/crm/routes.tsx'),
        'utf8'
      );
      const salesRoutesSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/features/sales/routes.tsx'),
        'utf8'
      );
      const platformRoutesSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/features/platform/routes.tsx'),
        'utf8'
      );
      const rolesPageSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/features/platform/modules/rbac/pages/RolesPage.tsx'),
        'utf8'
      );

      assert.ok(crmRoutesSrc.includes('RoutePermissionGuard permission="crm.leads.view"'));
      assert.ok(salesRoutesSrc.includes('RoutePermissionGuard permission="sales.customer.view"'));
      assert.ok(platformRoutesSrc.includes('RoutePermissionGuard permission="platform.role.view"'));
      assert.ok(platformRoutesSrc.includes('RoutePermissionGuard permission="platform.audit.view"'));
      assert.ok(rolesPageSrc.includes('const { isOwner } = usePermissions()'));
      assert.ok(rolesPageSrc.includes("!r.isSystem || (r.slug !== 'owner' && isOwner)"));
    });
  });

  describe('7. Platform Modules Authorization & Dry-Run Reconciliation', () => {
    it('GET /api/v1/platform/modules allows Owner/Member discovery and blocks zero-permission members', async () => {
      const zeroRoleAuth = await registerAndLogin(
        `p1a_zero_${Date.now()}@tarunaerp.com`,
        'Zero',
        'Perms'
      );
      await db.insert(organizationMemberships).values({
        organizationId: orgAId,
        userId: zeroRoleAuth.userId,
        status: 'ACTIVE',
      });

      const zeroRes = await fetch(`${baseUrl}/api/v1/platform/modules`, {
        headers: {
          Authorization: `Bearer ${zeroRoleAuth.token}`,
          'X-Organization-ID': orgAId,
        },
      });
      assert.equal(zeroRes.status, 403);

      const memberListRes = await fetch(`${baseUrl}/api/v1/platform/modules`, {
        headers: {
          Authorization: `Bearer ${memberToken}`,
          'X-Organization-ID': orgAId,
        },
      });
      assert.equal(memberListRes.status, 200);

      // Detailed module diagnostics endpoint remains restricted to admin/settings/role permissions
      const memberDetailRes = await fetch(`${baseUrl}/api/v1/platform/modules/non_existent_module`, {
        headers: {
          Authorization: `Bearer ${memberToken}`,
          'X-Organization-ID': orgAId,
        },
      });
      assert.equal(memberDetailRes.status, 403);

      const ownerDetailRes = await fetch(`${baseUrl}/api/v1/platform/modules/non_existent_module`, {
        headers: {
          Authorization: `Bearer ${ownerToken}`,
          'X-Organization-ID': orgAId,
        },
      });
      assert.equal(ownerDetailRes.status, 404);
    });

    it('reconcileHistoricalMemberPermissions dryRun reports accurately without modifying data', async () => {
      const report = await reconcileHistoricalMemberPermissions({ dryRun: true });
      assert.equal(report.dryRun, true);
      assert.equal(report.deletedRows, 0);
      assert.equal(typeof report.affectedOrganizationsCount, 'number');
      assert.equal(typeof report.totalExcessiveRows, 'number');
    });
  });
});
