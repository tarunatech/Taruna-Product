import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'node:http';
import { and, eq, inArray } from 'drizzle-orm';
import { createApp } from '../src/app';
import { db } from '../src/database/db';
import {
  customers,
  employees,
  hrExpenses,
  invoices,
  leaveRequests,
  organizationEntitlements,
  organizationMembershipRoles,
  organizationMemberships,
  organizationSubscriptions,
  organizations,
  permissions,
  platformAuditLogs,
  platformGlobalAuditLogs,
  purchaseOrderItems,
  purchaseOrders,
  purchaseRequests,
  rolePermissions,
  roles,
  salesOrderItems,
  salesOrders,
  supplierBills,
  suppliers,
  users,
} from '../src/database/schema';
import { DashboardService } from '../src/modules/dashboard/services/dashboard.service';
import { DashboardRepository } from '../src/modules/dashboard/repositories/dashboard.repository';
import { MemberWorkspaceEntitlementsDto } from '../src/platform/subscriptions/subscriptionSummary.service';
import { StandardErrorCode } from '../src/platform/contracts/api/api.types';

const FORBIDDEN_DASHBOARD_KEYS = new Set([
  'salary',
  'planCode',
  'planName',
  'planId',
  'planCodeSnapshot',
  'planNameSnapshot',
  'priceCents',
  'priceCentsSnapshot',
  'diagnosticReason',
  'overrideReason',
  'suspensionReason',
  'cancellationReason',
  'passwordHash',
  'password',
  'ipAddress',
  'userAgent',
]);

function assertSafeSummaryPayload(payload: any): void {
  const walk = (node: unknown, path = 'root'): void => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach((item, idx) => walk(item, `${path}[${idx}]`));
      return;
    }
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      assert.equal(
        FORBIDDEN_DASHBOARD_KEYS.has(k),
        false,
        `Forbidden key "${k}" leaked at ${path}.${k}`
      );
      walk(v, `${path}.${k}`);
    }
  };
  walk(payload);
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

describe('UX-2C Step 1 — Backend Tenant Dashboard Summary API', () => {
  let appServer: Server;
  let baseUrl = '';

  const createdUserIds: string[] = [];
  const createdOrgIds: string[] = [];

  let ownerUserId = '';
  let ownerToken = '';
  let adminUserId = '';
  let adminToken = '';
  let memberUserId = '';
  let memberToken = '';
  let invoiceCustomUserId = '';
  let invoiceCustomToken = '';
  let crmOnlyUserId = '';
  let crmOnlyToken = '';
  let platformOwnerUserId = '';
  let platformOwnerToken = '';

  let orgPrimaryId = '';
  let orgOtherId = '';
  let orgExpiredId = '';
  let orgCancelledId = '';
  let orgMissingSubId = '';
  let orgCorruptEntId = '';
  let orgSuspendedId = '';

  async function registerAndLogin(prefix: string) {
    const email = `ux2c1_${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}@tarunaerp.com`;
    const password = 'Password123!';

    const reg = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, firstName: 'UX2C1', lastName: prefix }),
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

    return { userId, token };
  }

  async function createOrg(token: string, name: string): Promise<string> {
    const slug = `ux2c1-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    const res = await fetch(`${baseUrl}/api/v1/organizations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ name, slug }),
    });
    assert.equal(res.status, 201, `Create org failed for ${name}`);
    const orgId = ((await res.json()) as any).data.id as string;
    createdOrgIds.push(orgId);
    return orgId;
  }

  async function addMemberWithSystemRole(
    orgId: string,
    userId: string,
    roleSlug: 'admin' | 'member'
  ) {
    const [roleRow] = await db
      .select()
      .from(roles)
      .where(and(eq(roles.organizationId, orgId), eq(roles.slug, roleSlug)))
      .limit(1);
    assert.ok(roleRow, `Role "${roleSlug}" not found in org ${orgId}`);

    const [membership] = await db
      .insert(organizationMemberships)
      .values({
        organizationId: orgId,
        userId,
        status: 'ACTIVE',
      })
      .returning();

    await db.insert(organizationMembershipRoles).values({
      membershipId: membership.id,
      roleId: roleRow.id,
    });
  }

  async function addMemberWithCustomPermissions(
    orgId: string,
    userId: string,
    roleSlug: string,
    permissionKeys: string[]
  ) {
    const [customRole] = await db
      .insert(roles)
      .values({
        organizationId: orgId,
        name: `Custom ${roleSlug}`,
        slug: roleSlug,
        isSystem: false,
      })
      .returning();

    if (permissionKeys.length > 0) {
      const permRows = await db
        .select()
        .from(permissions)
        .where(inArray(permissions.key, permissionKeys));
      assert.equal(
        permRows.length,
        permissionKeys.length,
        `Missing expected permission keys: ${permissionKeys.join(', ')}`
      );

      await db.insert(rolePermissions).values(
        permRows.map((p) => ({
          roleId: customRole.id,
          permissionId: p.id,
        }))
      );
    }

    const [membership] = await db
      .insert(organizationMemberships)
      .values({
        organizationId: orgId,
        userId,
        status: 'ACTIVE',
      })
      .returning();

    await db.insert(organizationMembershipRoles).values({
      membershipId: membership.id,
      roleId: customRole.id,
    });
  }

  async function getDashboardSummary(token: string, orgId?: string) {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${token}`,
    };
    if (orgId !== undefined) {
      headers['x-organization-id'] = orgId;
    }
    const res = await fetch(`${baseUrl}/api/v1/dashboard/summary`, { headers });
    const body = (await res.json()) as any;
    return { status: res.status, body };
  }

  before(async () => {
    const app = createApp();
    appServer = await new Promise<Server>((resolve) => {
      const server = app.listen(0, () => resolve(server));
    });
    const addr = appServer.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Failed to bind test server');
    }
    baseUrl = `http://127.0.0.1:${addr.port}`;

    const owner = await registerAndLogin('owner');
    ownerUserId = owner.userId;
    ownerToken = owner.token;

    const admin = await registerAndLogin('admin');
    adminUserId = admin.userId;
    adminToken = admin.token;

    const member = await registerAndLogin('member');
    memberUserId = member.userId;
    memberToken = member.token;

    const invUser = await registerAndLogin('inv');
    invoiceCustomUserId = invUser.userId;
    invoiceCustomToken = invUser.token;

    const crmUser = await registerAndLogin('crm');
    crmOnlyUserId = crmUser.userId;
    crmOnlyToken = crmUser.token;

    const po = await registerAndLogin('powner');
    platformOwnerUserId = po.userId;
    await db
      .update(users)
      .set({ platformRole: 'PLATFORM_OWNER' })
      .where(eq(users.id, platformOwnerUserId));
    // Re-login to mint token with PLATFORM_OWNER role
    const poLogin = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: (
          await db.select().from(users).where(eq(users.id, platformOwnerUserId)).limit(1)
        )[0].email,
        password: 'Password123!',
      }),
    });
    platformOwnerToken = ((await poLogin.json()) as any).data.accessToken as string;

    orgPrimaryId = await createOrg(ownerToken, 'UX2C1 Primary Org');
    orgOtherId = await createOrg(ownerToken, 'UX2C1 Other Org');
    orgExpiredId = await createOrg(ownerToken, 'UX2C1 Expired Org');
    orgCancelledId = await createOrg(ownerToken, 'UX2C1 Cancelled Org');
    orgMissingSubId = await createOrg(ownerToken, 'UX2C1 Missing Sub Org');
    orgCorruptEntId = await createOrg(ownerToken, 'UX2C1 Corrupt Ent Org');
    orgSuspendedId = await createOrg(ownerToken, 'UX2C1 Suspended Org');

    // Add roles to orgPrimary
    await addMemberWithSystemRole(orgPrimaryId, adminUserId, 'admin');
    await addMemberWithSystemRole(orgPrimaryId, memberUserId, 'member');
    await addMemberWithCustomPermissions(orgPrimaryId, invoiceCustomUserId, 'invoice-team', [
      'sales.invoice.view',
      'platform.member.view',
    ]);
    await addMemberWithCustomPermissions(orgPrimaryId, crmOnlyUserId, 'crm-only', [
      'crm.dashboard.view',
    ]);

    // Configure Primary Org: valid ACTIVE commercial subscription + PLAN entitlements
    await db
      .update(organizationSubscriptions)
      .set({
        status: 'ACTIVE',
        billingCycle: 'MONTHLY',
        isCurrent: true,
        currentPeriodStart: new Date(Date.now() - 24 * 60 * 60 * 1000),
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        trialStartsAt: null,
        trialEndsAt: null,
        suspendedAt: null,
        preSuspensionStatus: null,
        endedAt: null,
      })
      .where(eq(organizationSubscriptions.organizationId, orgPrimaryId));
    await db
      .update(organizationEntitlements)
      .set({ source: 'PLAN' })
      .where(eq(organizationEntitlements.organizationId, orgPrimaryId));

    // Seed OrgPrimary business data:
    // 1. Sales: 2 customers, 4 orders (with multiple order items to verify no join duplicate counts), 5 invoices
    const [cust1, cust2] = await db
      .insert(customers)
      .values([
        {
          organizationId: orgPrimaryId,
          customerCode: 'CUST-001',
          name: 'Alpha Corp',
          email: 'alpha@example.com',
          status: 'ACTIVE',
        },
        {
          organizationId: orgPrimaryId,
          customerCode: 'CUST-002',
          name: 'Beta LLC',
          email: 'beta@example.com',
          status: 'INACTIVE',
        },
      ])
      .returning();

    const insertedOrders = await db
      .insert(salesOrders)
      .values([
        {
          organizationId: orgPrimaryId,
          orderNumber: 'SO-001',
          customerId: cust1.id,
          status: 'DRAFT',
          totalAmount: 100,
          currency: 'USD',
        },
        {
          organizationId: orgPrimaryId,
          orderNumber: 'SO-002',
          customerId: cust1.id,
          status: 'CONFIRMED',
          totalAmount: 200,
          currency: 'USD',
        },
        {
          organizationId: orgPrimaryId,
          orderNumber: 'SO-003',
          customerId: cust2.id,
          status: 'DELIVERED',
          totalAmount: 300,
          currency: 'USD',
        },
        {
          organizationId: orgPrimaryId,
          orderNumber: 'SO-004',
          customerId: cust2.id,
          status: 'CANCELLED',
          totalAmount: 400,
          currency: 'USD',
        },
      ])
      .returning();

    // Multiple line items per order must never duplicate order count
    await db.insert(salesOrderItems).values([
      { organizationId: orgPrimaryId, salesOrderId: insertedOrders[0].id, itemDescription: 'Item A' },
      { organizationId: orgPrimaryId, salesOrderId: insertedOrders[0].id, itemDescription: 'Item B' },
      { organizationId: orgPrimaryId, salesOrderId: insertedOrders[1].id, itemDescription: 'Item C' },
    ]);

    await db.insert(invoices).values([
      {
        organizationId: orgPrimaryId,
        invoiceNumber: 'INV-001',
        customerId: cust1.id,
        status: 'DRAFT',
        totalAmount: 100,
        amountPaid: 0,
        amountDue: 100,
        currency: 'USD',
      },
      {
        organizationId: orgPrimaryId,
        invoiceNumber: 'INV-002',
        customerId: cust1.id,
        status: 'SENT',
        totalAmount: 300,
        amountPaid: 49.5,
        amountDue: 250.5,
        currency: 'usd',
      },
      {
        organizationId: orgPrimaryId,
        invoiceNumber: 'INV-003',
        customerId: cust2.id,
        status: 'OVERDUE',
        totalAmount: 1000,
        amountPaid: 0,
        amountDue: 1000,
        currency: 'INR',
      },
      {
        organizationId: orgPrimaryId,
        invoiceNumber: 'INV-004',
        customerId: cust2.id,
        status: 'PAID',
        totalAmount: 500,
        amountPaid: 500,
        amountDue: 0,
        currency: 'USD',
      },
      {
        organizationId: orgPrimaryId,
        invoiceNumber: 'INV-005',
        customerId: cust2.id,
        status: 'CANCELLED',
        totalAmount: 700,
        amountPaid: 0,
        amountDue: 700,
        currency: 'USD',
      },
    ]);

    // 2. Purchase: 2 suppliers, 3 PRs (1 SUBMITTED), 3 POs (with multiple items, 1 open), 4 Bills (1 RECEIVED USD, 1 OVERDUE invalid -> 'UNKNOWN')
    const [sup1] = await db
      .insert(suppliers)
      .values([
        {
          organizationId: orgPrimaryId,
          supplierCode: 'SUP-001',
          name: 'Apex Supply',
          email: 'apex@supply.com',
        },
        {
          organizationId: orgPrimaryId,
          supplierCode: 'SUP-002',
          name: 'Zenith Goods',
          email: 'zenith@supply.com',
        },
      ])
      .returning();

    await db.insert(purchaseRequests).values([
      { organizationId: orgPrimaryId, requestNumber: 'PR-001', status: 'DRAFT' },
      { organizationId: orgPrimaryId, requestNumber: 'PR-002', status: 'SUBMITTED' },
      { organizationId: orgPrimaryId, requestNumber: 'PR-003', status: 'APPROVED' },
    ]);

    const insertedPos = await db
      .insert(purchaseOrders)
      .values([
        {
          organizationId: orgPrimaryId,
          orderNumber: 'PO-001',
          supplierId: sup1.id,
          status: 'SENT',
        },
        {
          organizationId: orgPrimaryId,
          orderNumber: 'PO-002',
          supplierId: sup1.id,
          status: 'RECEIVED',
        },
        {
          organizationId: orgPrimaryId,
          orderNumber: 'PO-003',
          supplierId: sup1.id,
          status: 'CANCELLED',
        },
      ])
      .returning();

    await db.insert(purchaseOrderItems).values([
      { organizationId: orgPrimaryId, purchaseOrderId: insertedPos[0].id, itemDescription: 'PO Line 1' },
      { organizationId: orgPrimaryId, purchaseOrderId: insertedPos[0].id, itemDescription: 'PO Line 2' },
    ]);

    await db.insert(supplierBills).values([
      {
        organizationId: orgPrimaryId,
        billNumber: 'BILL-001',
        supplierId: sup1.id,
        status: 'DRAFT',
        totalAmount: 150,
        amountDue: 150,
        currency: 'USD',
      },
      {
        organizationId: orgPrimaryId,
        billNumber: 'BILL-002',
        supplierId: sup1.id,
        status: 'RECEIVED',
        totalAmount: 300,
        amountDue: 300,
        currency: 'USD',
      },
      {
        organizationId: orgPrimaryId,
        billNumber: 'BILL-003',
        supplierId: sup1.id,
        status: 'PAID',
        totalAmount: 400,
        amountDue: 0,
        currency: 'USD',
      },
      {
        organizationId: orgPrimaryId,
        billNumber: 'BILL-004',
        supplierId: sup1.id,
        status: 'CANCELLED',
        totalAmount: 999,
        amountDue: 999,
        currency: 'USD',
      },
    ]);

    // 3. HR: 4 employees (2 ACTIVE with sensitive salary set), 3 leave (2 PENDING), expenses with malformed & non-ASCII currencies
    const [emp1, emp2] = await db
      .insert(employees)
      .values([
        {
          organizationId: orgPrimaryId,
          employeeCode: 'EMP-001',
          firstName: 'Ada',
          lastName: 'Lovelace',
          email: 'ada@primary.com',
          salary: '145000.00',
          status: 'ACTIVE',
        },
        {
          organizationId: orgPrimaryId,
          employeeCode: 'EMP-002',
          firstName: 'Grace',
          lastName: 'Hopper',
          email: 'grace@primary.com',
          salary: '160000.00',
          status: 'ACTIVE',
        },
        {
          organizationId: orgPrimaryId,
          employeeCode: 'EMP-003',
          firstName: 'Alan',
          lastName: 'Turing',
          email: 'alan@primary.com',
          salary: '150000.00',
          status: 'ON_LEAVE',
        },
        {
          organizationId: orgPrimaryId,
          employeeCode: 'EMP-004',
          firstName: 'Linus',
          lastName: 'Torvalds',
          email: 'linus@primary.com',
          status: 'TERMINATED',
        },
      ])
      .returning();

    await db.insert(leaveRequests).values([
      {
        organizationId: orgPrimaryId,
        employeeId: emp1.id,
        leaveType: 'ANNUAL',
        startDate: new Date(),
        endDate: new Date(),
        totalDays: '2.0',
        status: 'PENDING',
      },
      {
        organizationId: orgPrimaryId,
        employeeId: emp2.id,
        leaveType: 'SICK',
        startDate: new Date(),
        endDate: new Date(),
        totalDays: '1.0',
        status: 'PENDING',
      },
      {
        organizationId: orgPrimaryId,
        employeeId: emp1.id,
        leaveType: 'CASUAL',
        startDate: new Date(),
        endDate: new Date(),
        totalDays: '1.0',
        status: 'APPROVED',
      },
    ]);

    await db.insert(hrExpenses).values([
      {
        organizationId: orgPrimaryId,
        employeeId: emp1.id,
        title: 'Flight',
        category: 'TRAVEL',
        amount: '450.00',
        currency: 'eur',
        expenseDate: new Date(),
        status: 'SUBMITTED',
      },
      {
        organizationId: orgPrimaryId,
        employeeId: emp2.id,
        title: 'Blank currency',
        category: 'OFFICE',
        amount: '25.00',
        currency: '   ',
        expenseDate: new Date(),
        status: 'SUBMITTED',
      },
      {
        organizationId: orgPrimaryId,
        employeeId: emp2.id,
        title: 'Malformed code',
        category: 'OFFICE',
        amount: '30.00',
        currency: 'ABCD',
        expenseDate: new Date(),
        status: 'SUBMITTED',
      },
      {
        organizationId: orgPrimaryId,
        employeeId: emp2.id,
        title: 'Non-ASCII currency',
        category: 'OFFICE',
        amount: '45.00',
        currency: 'éur',
        expenseDate: new Date(),
        status: 'SUBMITTED',
      },
      {
        organizationId: orgPrimaryId,
        employeeId: emp1.id,
        title: 'Approved claim excluded',
        category: 'MEALS',
        amount: '999.00',
        currency: 'USD',
        expenseDate: new Date(),
        status: 'APPROVED',
      },
    ]);

    // Seed OrgOther data to verify strict tenant isolation + empty financial state checks later
    const [otherCust] = await db
      .insert(customers)
      .values({
        organizationId: orgOtherId,
        customerCode: 'OTH-1',
        name: 'Other Tenant Cust',
        email: 'other@tenant.com',
      })
      .returning();

    await db.insert(invoices).values({
      organizationId: orgOtherId,
      invoiceNumber: 'OTH-INV-1',
      customerId: otherCust.id,
      status: 'PAID', // PAID invoice only -> empty unpaid receivables dataset!
      totalAmount: 5000,
      amountPaid: 5000,
      amountDue: 0,
      currency: 'USD',
    });

    // Configure subscription lifecycle fixtures
    await db
      .update(organizationSubscriptions)
      .set({
        status: 'EXPIRED',
        isCurrent: true,
        currentPeriodStart: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000),
        currentPeriodEnd: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      })
      .where(eq(organizationSubscriptions.organizationId, orgExpiredId));

    await db
      .update(organizationSubscriptions)
      .set({
        status: 'CANCELLED',
        isCurrent: true,
        cancellationEffectiveAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
        currentPeriodEnd: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
      })
      .where(eq(organizationSubscriptions.organizationId, orgCancelledId));

    await db
      .delete(organizationSubscriptions)
      .where(eq(organizationSubscriptions.organizationId, orgMissingSubId));

    await db
      .delete(organizationEntitlements)
      .where(eq(organizationEntitlements.organizationId, orgCorruptEntId));

    await db
      .update(organizations)
      .set({ status: 'SUSPENDED' })
      .where(eq(organizations.id, orgSuspendedId));
  });

  after(async () => {
    if (createdOrgIds.length > 0) {
      await db.delete(invoices).where(inArray(invoices.organizationId, createdOrgIds));
      await db.delete(salesOrderItems).where(inArray(salesOrderItems.organizationId, createdOrgIds));
      await db.delete(salesOrders).where(inArray(salesOrders.organizationId, createdOrgIds));
      await db.delete(customers).where(inArray(customers.organizationId, createdOrgIds));
      await db.delete(supplierBills).where(inArray(supplierBills.organizationId, createdOrgIds));
      await db
        .delete(purchaseOrderItems)
        .where(inArray(purchaseOrderItems.organizationId, createdOrgIds));
      await db.delete(purchaseOrders).where(inArray(purchaseOrders.organizationId, createdOrgIds));
      await db
        .delete(purchaseRequests)
        .where(inArray(purchaseRequests.organizationId, createdOrgIds));
      await db.delete(suppliers).where(inArray(suppliers.organizationId, createdOrgIds));
      await db.delete(hrExpenses).where(inArray(hrExpenses.organizationId, createdOrgIds));
      await db.delete(leaveRequests).where(inArray(leaveRequests.organizationId, createdOrgIds));
      await db.delete(employees).where(inArray(employees.organizationId, createdOrgIds));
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
    if (createdUserIds.length > 0) {
      await db
        .delete(platformGlobalAuditLogs)
        .where(inArray(platformGlobalAuditLogs.actorUserId, createdUserIds));
      await db.delete(users).where(inArray(users.id, createdUserIds));
    }
    if (appServer) {
      appServer.closeAllConnections?.();
      await new Promise<void>((resolve) => appServer.close(() => resolve()));
    }
  });

  describe('1. Query Safety — Inaccessible Module Repositories Never Invoked', () => {
    function createSpiedRepo() {
      const counts = {
        salesCustomers: 0,
        salesOrders: 0,
        salesInvoices: 0,
        purchaseSuppliers: 0,
        purchaseRequests: 0,
        purchaseOrders: 0,
        purchaseBills: 0,
        hrEmployees: 0,
        hrLeave: 0,
        hrExpenses: 0,
        teamMembers: 0,
      };

      const repo = new DashboardRepository();
      repo.getSalesCustomersSummary = async () => {
        counts.salesCustomers++;
        return { totalCustomers: 1 };
      };
      repo.getSalesOrdersSummary = async () => {
        counts.salesOrders++;
        return { totalOrders: 1, openOrders: 1 };
      };
      repo.getSalesInvoicesSummary = async () => {
        counts.salesInvoices++;
        return {
          totalInvoices: 1,
          unpaidInvoicesCount: 1,
          hasMixedCurrencies: false,
          outstandingReceivables: 100,
          outstandingReceivablesByCurrency: [{ currency: 'USD', amountDue: 100, invoiceCount: 1 }],
        };
      };
      repo.getPurchaseSuppliersSummary = async () => {
        counts.purchaseSuppliers++;
        return { totalSuppliers: 1 };
      };
      repo.getPurchaseRequestsSummary = async () => {
        counts.purchaseRequests++;
        return { totalRequests: 1, pendingRequests: 1 };
      };
      repo.getPurchaseOrdersSummary = async () => {
        counts.purchaseOrders++;
        return { totalOrders: 1, openOrders: 1 };
      };
      repo.getPurchaseBillsSummary = async () => {
        counts.purchaseBills++;
        return {
          totalBills: 1,
          unpaidBillsCount: 1,
          hasMixedCurrencies: false,
          unpaidBillsAmount: 50,
          unpaidBillsByCurrency: [{ currency: 'USD', amountDue: 50, billCount: 1 }],
        };
      };
      repo.getHrEmployeesSummary = async () => {
        counts.hrEmployees++;
        return { activeEmployees: 2, totalEmployees: 2 };
      };
      repo.getHrLeaveSummary = async () => {
        counts.hrLeave++;
        return { pendingLeaveRequests: 1 };
      };
      repo.getHrExpensesSummary = async () => {
        counts.hrExpenses++;
        return {
          submittedExpensesCount: 1,
          hasMixedCurrencies: false,
          submittedExpensesAmount: 20,
          submittedExpensesByCurrency: [{ currency: 'USD', amount: 20, count: 1 }],
        };
      };
      repo.getActiveMembersSummary = async () => {
        counts.teamMembers++;
        return { activeMembers: 3 };
      };

      return { repo, counts };
    }

    it('Invokes ZERO operational or team queries when workspace is expired with enforcement enabled (even for Owner)', async () => {
      const { repo, counts } = createSpiedRepo();
      const stubEntitlements = async (): Promise<MemberWorkspaceEntitlementsDto> => ({
        organizationId: 'org-1',
        enforcementEnabled: true,
        workspaceAccessible: false,
        effectiveStatus: 'EXPIRED',
        modules: [
          { productKey: 'ERP', moduleKey: 'sales', isEnabled: true, isAccessible: false },
          { productKey: 'ERP', moduleKey: 'purchase', isEnabled: true, isAccessible: false },
          { productKey: 'ERP', moduleKey: 'hr', isEnabled: true, isAccessible: false },
        ],
      });

      const service = new DashboardService(repo, stubEntitlements);
      const result = await service.getSummary({
        organizationId: 'org-1',
        roleSlugs: ['owner'],
        permissions: [],
      });

      assert.equal(result.workspaceAccessible, false);
      assert.equal(result.modules.sales.availability, 'workspace_restricted');
      assert.equal(result.modules.sales.metrics, null);
      assert.equal(result.modules.purchase.availability, 'workspace_restricted');
      assert.equal(result.modules.hr.availability, 'workspace_restricted');
      assert.equal(result.team.availability, 'workspace_restricted');
      assert.equal(result.team.metrics, null);
      assert.deepEqual(counts, {
        salesCustomers: 0,
        salesOrders: 0,
        salesInvoices: 0,
        purchaseSuppliers: 0,
        purchaseRequests: 0,
        purchaseOrders: 0,
        purchaseBills: 0,
        hrEmployees: 0,
        hrLeave: 0,
        hrExpenses: 0,
        teamMembers: 0,
      });
    });

    it('Invokes ONLY permitted resource queries for granular custom role & excludes disabled modules', async () => {
      const { repo, counts } = createSpiedRepo();
      const stubEntitlements = async (): Promise<MemberWorkspaceEntitlementsDto> => ({
        organizationId: 'org-1',
        enforcementEnabled: true,
        workspaceAccessible: true,
        effectiveStatus: 'TRIALING',
        modules: [
          { productKey: 'ERP', moduleKey: 'sales', isEnabled: true, isAccessible: true },
          { productKey: 'ERP', moduleKey: 'purchase', isEnabled: true, isAccessible: true },
          { productKey: 'ERP', moduleKey: 'hr', isEnabled: false, isAccessible: false },
        ],
      });

      const service = new DashboardService(repo, stubEntitlements);
      const result = await service.getSummary({
        organizationId: 'org-1',
        roleSlugs: ['custom-role'],
        permissions: ['sales.invoice.view', 'hr.employee.view'], // HR is disabled so hrEmployees MUST NOT run
      });

      assert.equal(result.modules.sales.availability, 'available');
      assert.equal(result.modules.sales.metrics?.customers, null);
      assert.equal(result.modules.sales.metrics?.orders, null);
      assert.ok(result.modules.sales.metrics?.invoices);
      assert.equal(result.modules.purchase.availability, 'permission_denied');
      assert.equal(result.modules.purchase.metrics, null);
      assert.equal(result.modules.hr.availability, 'module_disabled');
      assert.equal(result.modules.hr.metrics, null);
      assert.equal(result.team.availability, 'permission_denied');

      assert.deepEqual(counts, {
        salesCustomers: 0,
        salesOrders: 0,
        salesInvoices: 1,
        purchaseSuppliers: 0,
        purchaseRequests: 0,
        purchaseOrders: 0,
        purchaseBills: 0,
        hrEmployees: 0,
        hrLeave: 0,
        hrExpenses: 0,
        teamMembers: 0,
      });
    });
  });

  describe('2. Authorization, Tenant Isolation & Data Accuracy (Enforcement Enabled)', () => {
    it('Returns full SQL-aggregated multi-currency metrics for Owner without salary or sensitive leaks', async () => {
      await withEnforcementFlag(true, async () => {
        const { status, body } = await getDashboardSummary(ownerToken, orgPrimaryId);
        assert.equal(status, 200);
        assertSafeSummaryPayload(body);

        const data = body.data;
        assert.equal(data.organizationId, orgPrimaryId);
        assert.equal(data.enforcementEnabled, true);
        assert.equal(data.workspaceAccessible, true);
        assert.equal(data.effectiveStatus, 'ACTIVE');

        // Sales verification (mixed currencies INR + USD; no join duplicates; DRAFT/PAID/CANCELLED excluded from receivables)
        assert.equal(data.modules.sales.availability, 'available');
        assert.deepEqual(data.modules.sales.metrics.customers, { totalCustomers: 2 });
        assert.deepEqual(data.modules.sales.metrics.orders, { totalOrders: 4, openOrders: 2 });
        assert.deepEqual(data.modules.sales.metrics.invoices, {
          totalInvoices: 5,
          unpaidInvoicesCount: 2,
          hasMixedCurrencies: true,
          outstandingReceivables: null,
          outstandingReceivablesByCurrency: [
            { currency: 'INR', amountDue: 1000, invoiceCount: 1 },
            { currency: 'USD', amountDue: 250.5, invoiceCount: 1 },
          ],
        });

        // Purchase verification (single currency USD)
        assert.equal(data.modules.purchase.availability, 'available');
        assert.deepEqual(data.modules.purchase.metrics.suppliers, { totalSuppliers: 2 });
        assert.deepEqual(data.modules.purchase.metrics.requests, {
          totalRequests: 3,
          pendingRequests: 1,
        });
        assert.deepEqual(data.modules.purchase.metrics.orders, { totalOrders: 3, openOrders: 1 });
        assert.deepEqual(data.modules.purchase.metrics.bills, {
          totalBills: 4,
          unpaidBillsCount: 1,
          hasMixedCurrencies: false,
          unpaidBillsAmount: 300,
          unpaidBillsByCurrency: [{ currency: 'USD', amountDue: 300, billCount: 1 }],
        });

        // HR verification (EUR + UNKNOWN from blank/ABCD/non-ASCII; APPROVED excluded)
        assert.equal(data.modules.hr.availability, 'available');
        assert.deepEqual(data.modules.hr.metrics.employees, {
          activeEmployees: 2,
          totalEmployees: 4,
        });
        assert.deepEqual(data.modules.hr.metrics.leave, { pendingLeaveRequests: 2 });
        assert.deepEqual(data.modules.hr.metrics.expenses, {
          submittedExpensesCount: 4,
          hasMixedCurrencies: true,
          submittedExpensesAmount: null,
          submittedExpensesByCurrency: [
            { currency: 'EUR', amount: 450, count: 1 },
            { currency: 'UNKNOWN', amount: 100, count: 3 },
          ],
        });

        // Team count (owner + admin + member + inv + crm = 5)
        assert.equal(data.team.availability, 'available');
        assert.deepEqual(data.team.metrics, { activeMembers: 5 });
      });
    });

    it('Supports Admin role, restricted Member role, CRM-only user, and granular custom role', async () => {
      await withEnforcementFlag(true, async () => {
        const adminRes = await getDashboardSummary(adminToken, orgPrimaryId);
        assert.equal(adminRes.status, 200);
        assert.equal(adminRes.body.data.modules.sales.availability, 'available');
        assert.equal(adminRes.body.data.team.availability, 'available');

        const memberRes = await getDashboardSummary(memberToken, orgPrimaryId);
        assert.equal(memberRes.status, 200);
        assertSafeSummaryPayload(memberRes.body);
        assert.equal(memberRes.body.data.workspaceAccessible, true);
        assert.equal(memberRes.body.data.modules.sales.availability, 'permission_denied');
        assert.equal(memberRes.body.data.modules.sales.metrics, null);
        assert.equal(memberRes.body.data.modules.purchase.availability, 'permission_denied');
        assert.equal(memberRes.body.data.modules.hr.availability, 'permission_denied');
        assert.equal(memberRes.body.data.team.availability, 'permission_denied');
        assert.equal(memberRes.body.data.team.metrics, null);

        const crmRes = await getDashboardSummary(crmOnlyToken, orgPrimaryId);
        assert.equal(crmRes.status, 200);
        assert.equal(crmRes.body.data.modules.sales.availability, 'permission_denied');
        assert.equal(crmRes.body.data.modules.purchase.availability, 'permission_denied');
        assert.equal(crmRes.body.data.modules.hr.availability, 'permission_denied');
        assert.equal(crmRes.body.data.team.availability, 'permission_denied');

        const invRes = await getDashboardSummary(invoiceCustomToken, orgPrimaryId);
        assert.equal(invRes.status, 200);
        assert.equal(invRes.body.data.modules.sales.availability, 'available');
        assert.equal(invRes.body.data.modules.sales.metrics.customers, null);
        assert.equal(invRes.body.data.modules.sales.metrics.orders, null);
        assert.equal(invRes.body.data.modules.sales.metrics.invoices.unpaidInvoicesCount, 2);
        assert.equal(invRes.body.data.modules.purchase.availability, 'permission_denied');
        assert.equal(invRes.body.data.modules.hr.availability, 'permission_denied');
        assert.equal(invRes.body.data.team.availability, 'available');
        assert.deepEqual(invRes.body.data.team.metrics, { activeMembers: 5 });
      });
    });

    it('Rejects Platform Owner without tenant org context or with non-member org header', async () => {
      await withEnforcementFlag(true, async () => {
        const noHeader = await getDashboardSummary(platformOwnerToken);
        assert.equal(noHeader.status, 400);

        const foreignOrg = await getDashboardSummary(platformOwnerToken, orgPrimaryId);
        assert.equal(foreignOrg.status, 403);
      });
    });

    it('Isolates organizations cleanly & handles empty financial datasets', async () => {
      await withEnforcementFlag(true, async () => {
        const res = await getDashboardSummary(ownerToken, orgOtherId);
        assert.equal(res.status, 200);
        const data = res.body.data;
        assert.equal(data.organizationId, orgOtherId);
        assert.deepEqual(data.modules.sales.metrics.customers, { totalCustomers: 1 });
        assert.deepEqual(data.modules.sales.metrics.invoices, {
          totalInvoices: 1,
          unpaidInvoicesCount: 0,
          hasMixedCurrencies: false,
          outstandingReceivables: 0,
          outstandingReceivablesByCurrency: [],
        });
        assert.deepEqual(data.modules.purchase.metrics.bills, {
          totalBills: 0,
          unpaidBillsCount: 0,
          hasMixedCurrencies: false,
          unpaidBillsAmount: 0,
          unpaidBillsByCurrency: [],
        });
        assert.deepEqual(data.modules.hr.metrics.expenses, {
          submittedExpensesCount: 0,
          hasMixedCurrencies: false,
          submittedExpensesAmount: 0,
          submittedExpensesByCurrency: [],
        });
        assert.deepEqual(data.team.metrics, { activeMembers: 1 });
      });
    });
  });

  describe('3. Subscription, Entitlement & Enforcement Semantics', () => {
    it('Blocks module metrics on EXPIRED, CANCELLED, and MISSING subscriptions when enforcement is ON', async () => {
      await withEnforcementFlag(true, async () => {
        for (const [orgId, expectedStatus] of [
          [orgExpiredId, 'EXPIRED'],
          [orgCancelledId, 'CANCELLED'],
          [orgMissingSubId, 'MISSING'],
        ] as const) {
          const { status, body } = await getDashboardSummary(ownerToken, orgId);
          assert.equal(status, 200);
          assertSafeSummaryPayload(body);
          assert.equal(body.data.workspaceAccessible, false);
          assert.equal(body.data.effectiveStatus, expectedStatus);
          assert.equal(body.data.modules.sales.availability, 'workspace_restricted');
          assert.equal(body.data.modules.sales.isAccessible, false);
          assert.equal(body.data.modules.sales.metrics, null);
          assert.equal(body.data.modules.purchase.availability, 'workspace_restricted');
          assert.equal(body.data.modules.hr.availability, 'workspace_restricted');
          assert.equal(body.data.team.availability, 'workspace_restricted');
          assert.equal(body.data.team.metrics, null);
        }
      });
    });

    it('Excludes disabled modules even for Owner when enforcement is ON', async () => {
      await db
        .update(organizationEntitlements)
        .set({
          isEnabled: false,
          source: 'MANUAL_OVERRIDE',
          overrideReason: 'Test disabled module',
        })
        .where(
          and(
            eq(organizationEntitlements.organizationId, orgOtherId),
            eq(organizationEntitlements.productKey, 'ERP'),
            eq(organizationEntitlements.moduleKey, 'purchase')
          )
        );

      try {
        await withEnforcementFlag(true, async () => {
          const { status, body } = await getDashboardSummary(ownerToken, orgOtherId);
          assert.equal(status, 200);
          assert.equal(body.data.workspaceAccessible, true);
          assert.equal(body.data.effectiveStatus, 'TRIALING');
          assert.equal(body.data.modules.sales.availability, 'available');
          assert.equal(body.data.modules.purchase.availability, 'module_disabled');
          assert.equal(body.data.modules.purchase.isAccessible, false);
          assert.equal(body.data.modules.purchase.metrics, null);
        });
      } finally {
        await db
          .update(organizationEntitlements)
          .set({
            isEnabled: true,
            source: 'TRIAL',
            overrideReason: null,
          })
          .where(
            and(
              eq(organizationEntitlements.organizationId, orgOtherId),
              eq(organizationEntitlements.productKey, 'ERP'),
              eq(organizationEntitlements.moduleKey, 'purchase')
            )
          );
      }
    });

    it('Fails closed on suspended organization and corrupt entitlement state with enforcement ON', async () => {
      await withEnforcementFlag(true, async () => {
        const suspendedRes = await getDashboardSummary(ownerToken, orgSuspendedId);
        assert.equal(suspendedRes.status, 403);

        const corruptRes = await getDashboardSummary(ownerToken, orgCorruptEntId);
        assert.equal(corruptRes.status, 500);
        assert.equal(
          corruptRes.body.error?.code ?? corruptRes.body.code,
          StandardErrorCode.SUBSCRIPTION_INTEGRITY_ERROR
        );
        assertSafeSummaryPayload(corruptRes.body);
      });
    });

    it('Preserves legacy accessibility when enforcement is disabled', async () => {
      await withEnforcementFlag(false, async () => {
        const { status, body } = await getDashboardSummary(ownerToken, orgExpiredId);
        assert.equal(status, 200);
        assertSafeSummaryPayload(body);
        assert.equal(body.data.enforcementEnabled, false);
        assert.equal(body.data.workspaceAccessible, true);
        assert.equal(body.data.modules.sales.availability, 'available');
        assert.equal(body.data.modules.purchase.availability, 'available');
        assert.equal(body.data.modules.hr.availability, 'available');
        assert.equal(body.data.team.availability, 'available');
      });
    });
  });
});
