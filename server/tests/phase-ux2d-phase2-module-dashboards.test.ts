import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'node:http';
import { and, eq, inArray } from 'drizzle-orm';
import { createApp } from '../src/app';
import { db } from '../src/database/db';
import {
  attendance,
  customers,
  departments,
  employees,
  hrExpenses,
  invoices,
  leaveRequests,
  organizationEntitlements,
  organizationMembershipRoles,
  organizationMemberships,
  organizationSubscriptions,
  organizations,
  payments,
  permissions,
  platformAuditLogs,
  platformGlobalAuditLogs,
  purchaseOrders,
  purchaseRequests,
  quotations,
  receipts,
  rolePermissions,
  roles,
  salesOrders,
  supplierBills,
  suppliers,
  users,
} from '../src/database/schema';
import { SalesDashboardService } from '../src/modules/sales/dashboard/services/salesDashboard.service';
import { SalesDashboardRepository } from '../src/modules/sales/dashboard/repositories/salesDashboard.repository';
import { PurchaseDashboardService } from '../src/modules/purchase/dashboard/services/purchaseDashboard.service';
import { PurchaseDashboardRepository } from '../src/modules/purchase/dashboard/repositories/purchaseDashboard.repository';
import { HrDashboardService } from '../src/modules/hr/dashboard/services/hrDashboard.service';
import { HrDashboardRepository } from '../src/modules/hr/dashboard/repositories/hrDashboard.repository';
import { MemberWorkspaceEntitlementsDto } from '../src/platform/subscriptions/subscriptionSummary.service';

const FORBIDDEN_HR_KEYS = new Set([
  'salary',
  'payroll',
  'baseSalary',
  'bankAccount',
  'passwordHash',
  'password',
]);

function assertNoSensitiveHrData(payload: unknown): void {
  const walk = (node: unknown, curPath = 'root'): void => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach((item, idx) => walk(item, `${curPath}[${idx}]`));
      return;
    }
    for (const [key, val] of Object.entries(node as Record<string, unknown>)) {
      assert.equal(
        FORBIDDEN_HR_KEYS.has(key),
        false,
        `Sensitive field "${key}" leaked at ${curPath}.${key}`
      );
      walk(val, `${curPath}.${key}`);
    }
  };
  walk(payload);
}

async function withEnforcementFlag<T>(enabled: boolean, fn: () => Promise<T>): Promise<T> {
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

describe('UX-2D Phase 2 — Backend Module Dashboard Summary APIs (Sales, Purchase, HR)', () => {
  let appServer: Server;
  let baseUrl = '';

  const createdUserIds: string[] = [];
  const createdOrgIds: string[] = [];

  let ownerToken = '';
  let ownerUserId = '';
  let partialSalesToken = '';
  let partialPurchaseToken = '';
  let partialHrToken = '';
  let zeroPermToken = '';
  let platformOwnerToken = '';

  let orgPrimaryId = '';
  let orgOtherId = '';
  let orgExpiredId = '';
  let orgDisabledId = '';
  let orgCorruptId = '';
  let orgSuspendedId = '';

  async function registerAndLogin(prefix: string) {
    const email = `ux2d2_${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}@tarunaerp.com`;
    const password = 'Password123!';
    const reg = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, firstName: 'UX2D2', lastName: prefix }),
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
    return { userId, token, email };
  }

  async function createOrg(token: string, name: string): Promise<string> {
    const slug = `ux2d2-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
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

  async function addMemberWithPermissions(
    orgId: string,
    userId: string,
    roleSlug: string,
    permissionKeys: string[]
  ) {
    const [customRole] = await db
      .insert(roles)
      .values({
        organizationId: orgId,
        name: `Role ${roleSlug}`,
        slug: roleSlug,
        isSystem: false,
      })
      .returning();

    if (permissionKeys.length > 0) {
      const permRows = await db
        .select()
        .from(permissions)
        .where(inArray(permissions.key, permissionKeys));
      assert.equal(permRows.length, permissionKeys.length);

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

  async function fetchModuleSummary(
    module: 'sales' | 'purchase' | 'hr',
    token: string,
    orgId?: string
  ) {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${token}`,
    };
    if (orgId) {
      headers['x-organization-id'] = orgId;
    }
    const res = await fetch(`${baseUrl}/api/v1/${module}/dashboard/summary`, { headers });
    const body = (await res.json()) as any;
    return { status: res.status, body };
  }

  before(async () => {
    const app = createApp();
    appServer = await new Promise<Server>((resolve) => {
      const server = app.listen(0, () => resolve(server));
    });
    const addr = appServer.address();
    if (!addr || typeof addr === 'string') throw new Error('Failed to bind test server');
    baseUrl = `http://127.0.0.1:${addr.port}`;

    const owner = await registerAndLogin('owner');
    ownerUserId = owner.userId;
    ownerToken = owner.token;

    const pSales = await registerAndLogin('psales');
    partialSalesToken = pSales.token;

    const pPurchase = await registerAndLogin('ppurchase');
    partialPurchaseToken = pPurchase.token;

    const pHr = await registerAndLogin('phr');
    partialHrToken = pHr.token;

    const zPerm = await registerAndLogin('zero');
    zeroPermToken = zPerm.token;

    const po = await registerAndLogin('powner');
    await db.update(users).set({ platformRole: 'PLATFORM_OWNER' }).where(eq(users.id, po.userId));
    const poLogin = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: po.email, password: 'Password123!' }),
    });
    platformOwnerToken = ((await poLogin.json()) as any).data.accessToken as string;

    orgPrimaryId = await createOrg(ownerToken, 'UX2D2 Primary Org');
    orgOtherId = await createOrg(ownerToken, 'UX2D2 Other Org');
    orgExpiredId = await createOrg(ownerToken, 'UX2D2 Expired Org');
    orgDisabledId = await createOrg(ownerToken, 'UX2D2 Disabled Modules Org');
    orgCorruptId = await createOrg(ownerToken, 'UX2D2 Corrupt Ent Org');
    orgSuspendedId = await createOrg(ownerToken, 'UX2D2 Suspended Org');

    await addMemberWithPermissions(orgPrimaryId, pSales.userId, 'sales-inv-only', [
      'sales.invoice.view',
    ]);
    await addMemberWithPermissions(orgPrimaryId, pPurchase.userId, 'purchase-bill-only', [
      'purchase.bill.view',
    ]);
    await addMemberWithPermissions(orgPrimaryId, pHr.userId, 'hr-att-leave-only', [
      'hr.attendance.view',
      'hr.leave.view',
    ]);
    await addMemberWithPermissions(orgPrimaryId, zPerm.userId, 'no-module-perms', []);

    // Valid TRIALING subscriptions + entitlements are already provisioned by createOrg() for
    // orgPrimaryId, orgOtherId, orgDisabledId, orgCorruptId, and orgSuspendedId (with ERP:sales,
    // ERP:purchase, ERP:hr enabled). Only override the specific lifecycle fixtures below:

    // Expired org (preserves default TRIAL billingCycle to satisfy entitlement source invariant)
    await db
      .update(organizationSubscriptions)
      .set({
        status: 'EXPIRED',
        isCurrent: true,
        currentPeriodStart: new Date(Date.now() - 35 * 24 * 60 * 60 * 1000),
        currentPeriodEnd: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      })
      .where(eq(organizationSubscriptions.organizationId, orgExpiredId));

    // Disabled ERP:sales, ERP:purchase, ERP:hr on orgDisabledId via MANUAL_OVERRIDE
    await db
      .update(organizationEntitlements)
      .set({
        isEnabled: false,
        source: 'MANUAL_OVERRIDE',
        overrideReason: 'Test disabled module',
      })
      .where(
        and(
          eq(organizationEntitlements.organizationId, orgDisabledId),
          inArray(organizationEntitlements.moduleKey, ['sales', 'purchase', 'hr'])
        )
      );

    // Corrupt entitlements (missing rows) on orgCorruptId
    await db
      .delete(organizationEntitlements)
      .where(eq(organizationEntitlements.organizationId, orgCorruptId));

    // Suspended org
    await db
      .update(organizations)
      .set({ status: 'SUSPENDED' })
      .where(eq(organizations.id, orgSuspendedId));

    // ─── Seed Sales (>50 invoices + multi-currency + UNKNOWN) ────────────────
    const [cust1, cust2] = await db
      .insert(customers)
      .values([
        { organizationId: orgPrimaryId, customerCode: 'CUST-1', name: 'Alpha Corp', email: 'alpha@ux2d2.test', status: 'ACTIVE' },
        { organizationId: orgPrimaryId, customerCode: 'CUST-2', name: 'Beta Ltd', email: 'beta@ux2d2.test', status: 'ACTIVE' },
      ])
      .returning();

    await db.insert(quotations).values([
      { organizationId: orgPrimaryId, quotationNumber: 'QT-1', customerId: cust1.id, status: 'ACCEPTED', totalAmount: 1000, currency: 'USD' },
      { organizationId: orgPrimaryId, quotationNumber: 'QT-2', customerId: cust2.id, status: 'DRAFT', totalAmount: 500, currency: 'USD' },
    ]);

    await db.insert(salesOrders).values([
      { organizationId: orgPrimaryId, orderNumber: 'SO-1', customerId: cust1.id, status: 'CONFIRMED', totalAmount: 1000, currency: 'USD' },
      { organizationId: orgPrimaryId, orderNumber: 'SO-2', customerId: cust1.id, status: 'PROCESSING', totalAmount: 500, currency: 'INR' },
      { organizationId: orgPrimaryId, orderNumber: 'SO-3', customerId: cust2.id, status: 'DELIVERED', totalAmount: 400, currency: 'USD' },
      { organizationId: orgPrimaryId, orderNumber: 'SO-4', customerId: cust2.id, status: 'CANCELLED', totalAmount: 200, currency: 'USD' },
    ]);

    // 55 invoices (>50 to defeat any page-50 cap!):
    // - 50 USD SENT (totalAmount=100, amountDue=60 each -> 5000 invoiced, 3000 due)
    // - 1 INR OVERDUE (totalAmount=4000, amountDue=2500 -> INR invoiced=4000, due=2500)
    // - 1 bad currency 'X1' -> UNKNOWN SENT (totalAmount=250, amountDue=250)
    // - 1 USD PAID (totalAmount=900, amountDue=0 -> included in invoiced=900, NOT in outstanding)
    // - 1 USD DRAFT (totalAmount=777, amountDue=777 -> excluded from invoiced & outstanding)
    // - 1 USD CANCELLED (totalAmount=888, amountDue=888 -> excluded from invoiced & outstanding)
    const invoiceValues: Array<typeof invoices.$inferInsert> = [];
    for (let i = 1; i <= 50; i++) {
      invoiceValues.push({
        organizationId: orgPrimaryId,
        invoiceNumber: `INV-USD-${i}`,
        customerId: cust1.id,
        status: 'SENT',
        totalAmount: 100,
        amountPaid: 40,
        amountDue: 60,
        currency: 'USD',
      });
    }
    invoiceValues.push(
      {
        organizationId: orgPrimaryId,
        invoiceNumber: 'INV-INR-1',
        customerId: cust2.id,
        status: 'OVERDUE',
        totalAmount: 4000,
        amountPaid: 1500,
        amountDue: 2500,
        currency: 'inr',
      },
      {
        organizationId: orgPrimaryId,
        invoiceNumber: 'INV-UNK-1',
        customerId: cust2.id,
        status: 'SENT',
        totalAmount: 250,
        amountPaid: 0,
        amountDue: 250,
        currency: 'X1',
      },
      {
        organizationId: orgPrimaryId,
        invoiceNumber: 'INV-PAID-1',
        customerId: cust1.id,
        status: 'PAID',
        totalAmount: 900,
        amountPaid: 900,
        amountDue: 0,
        currency: 'USD',
      },
      {
        organizationId: orgPrimaryId,
        invoiceNumber: 'INV-DRAFT-1',
        customerId: cust1.id,
        status: 'DRAFT',
        totalAmount: 777,
        amountPaid: 0,
        amountDue: 777,
        currency: 'USD',
      },
      {
        organizationId: orgPrimaryId,
        invoiceNumber: 'INV-CANC-1',
        customerId: cust1.id,
        status: 'CANCELLED',
        totalAmount: 888,
        amountPaid: 0,
        amountDue: 888,
        currency: 'USD',
      }
    );
    const insertedInvoices = await db.insert(invoices).values(invoiceValues).returning();
    const sentUsdInv = insertedInvoices[0];

    await db.insert(payments).values([
      { organizationId: orgPrimaryId, paymentNumber: 'PAY-1', invoiceId: sentUsdInv.id, customerId: cust1.id, paymentMethod: 'BANK_TRANSFER', status: 'COMPLETED', amount: 40, currency: 'USD' },
      { organizationId: orgPrimaryId, paymentNumber: 'PAY-2', invoiceId: sentUsdInv.id, customerId: cust1.id, paymentMethod: 'UPI', status: 'COMPLETED', amount: 1500, currency: 'INR' },
      { organizationId: orgPrimaryId, paymentNumber: 'PAY-3', invoiceId: sentUsdInv.id, customerId: cust1.id, paymentMethod: 'CASH', status: 'FAILED', amount: 999, currency: 'USD' },
      { organizationId: orgPrimaryId, paymentNumber: 'PAY-4', invoiceId: sentUsdInv.id, customerId: cust1.id, paymentMethod: 'CASH', status: 'REFUNDED', amount: 500, currency: 'USD' },
    ]);

    // ─── Seed Purchase ───────────────────────────────────────────────────────
    const [sup1] = await db
      .insert(suppliers)
      .values([{ organizationId: orgPrimaryId, supplierCode: 'SUP-1', name: 'Global Supply Co', email: 'supply@ux2d2.test' }])
      .returning();

    await db.insert(purchaseRequests).values([
      { organizationId: orgPrimaryId, requestNumber: 'PR-1', supplierId: sup1.id, status: 'SUBMITTED', totalAmount: 300, currency: 'USD' },
      { organizationId: orgPrimaryId, requestNumber: 'PR-2', supplierId: sup1.id, status: 'APPROVED', totalAmount: 400, currency: 'USD' },
    ]);

    const [po1] = await db
      .insert(purchaseOrders)
      .values([
        { organizationId: orgPrimaryId, orderNumber: 'PO-1', supplierId: sup1.id, status: 'SENT', totalAmount: 500, currency: 'USD' },
        { organizationId: orgPrimaryId, orderNumber: 'PO-2', supplierId: sup1.id, status: 'PARTIALLY_RECEIVED', totalAmount: 600, currency: 'USD' },
        { organizationId: orgPrimaryId, orderNumber: 'PO-3', supplierId: sup1.id, status: 'RECEIVED', totalAmount: 700, currency: 'USD' },
        { organizationId: orgPrimaryId, orderNumber: 'PO-4', supplierId: sup1.id, status: 'CANCELLED', totalAmount: 800, currency: 'USD' },
      ])
      .returning();

    await db.insert(receipts).values([
      { organizationId: orgPrimaryId, receiptNumber: 'GRN-1', supplierId: sup1.id, purchaseOrderId: po1.id, status: 'CONFIRMED', totalAmount: 500, currency: 'USD' },
      { organizationId: orgPrimaryId, receiptNumber: 'GRN-2', supplierId: sup1.id, purchaseOrderId: po1.id, status: 'DRAFT', totalAmount: 100, currency: 'USD' },
    ]);

    const pastDueDate = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
    const futureDueDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await db.insert(supplierBills).values([
      { organizationId: orgPrimaryId, billNumber: 'BILL-1', supplierId: sup1.id, status: 'RECEIVED', dueDate: futureDueDate, totalAmount: 400, amountDue: 400, currency: 'USD' },
      { organizationId: orgPrimaryId, billNumber: 'BILL-2', supplierId: sup1.id, status: 'RECEIVED', dueDate: pastDueDate, totalAmount: 250, amountDue: 250, currency: 'USD' },
      { organizationId: orgPrimaryId, billNumber: 'BILL-3', supplierId: sup1.id, status: 'OVERDUE', dueDate: pastDueDate, totalAmount: 3000, amountDue: 3000, currency: 'INR' },
      { organizationId: orgPrimaryId, billNumber: 'BILL-4', supplierId: sup1.id, status: 'DRAFT', dueDate: pastDueDate, totalAmount: 999, amountDue: 999, currency: 'USD' },
      { organizationId: orgPrimaryId, billNumber: 'BILL-5', supplierId: sup1.id, status: 'CANCELLED', dueDate: pastDueDate, totalAmount: 888, amountDue: 888, currency: 'USD' },
    ]);

    // ─── Seed HR ─────────────────────────────────────────────────────────────
    const [dept1] = await db
      .insert(departments)
      .values([{ organizationId: orgPrimaryId, name: 'Engineering', code: 'ENG' }])
      .returning();

    const [emp1, emp2] = await db
      .insert(employees)
      .values([
        {
          organizationId: orgPrimaryId,
          employeeCode: 'EMP-1',
          firstName: 'Alice',
          lastName: 'Dev',
          email: `alice_${Date.now()}@ux2d2.com`,
          departmentId: dept1.id,
          salary: '145000.00',
          status: 'ACTIVE',
        },
        {
          organizationId: orgPrimaryId,
          employeeCode: 'EMP-2',
          firstName: 'Bob',
          lastName: 'Ops',
          email: `bob_${Date.now()}@ux2d2.com`,
          departmentId: dept1.id,
          salary: '95000.00',
          status: 'ON_LEAVE',
        },
        {
          organizationId: orgPrimaryId,
          employeeCode: 'EMP-3',
          firstName: 'Charlie',
          lastName: 'Former',
          email: `charlie_${Date.now()}@ux2d2.com`,
          departmentId: dept1.id,
          salary: '85000.00',
          status: 'TERMINATED',
        },
      ])
      .returning();

    const now = new Date();
    const todayNoonUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 12, 0, 0));
    const yesterdayUtc = new Date(todayNoonUtc.getTime() - 24 * 60 * 60 * 1000);
    const tomorrowUtc = new Date(todayNoonUtc.getTime() + 24 * 60 * 60 * 1000);

    await db.insert(attendance).values([
      { organizationId: orgPrimaryId, employeeId: emp1.id, date: todayNoonUtc, status: 'PRESENT' },
      { organizationId: orgPrimaryId, employeeId: emp2.id, date: todayNoonUtc, status: 'ABSENT' },
      // Must NOT count in today's attendance:
      { organizationId: orgPrimaryId, employeeId: emp1.id, date: yesterdayUtc, status: 'PRESENT' },
      { organizationId: orgPrimaryId, employeeId: emp2.id, date: tomorrowUtc, status: 'PRESENT' },
    ]);

    await db.insert(leaveRequests).values([
      { organizationId: orgPrimaryId, employeeId: emp2.id, leaveType: 'ANNUAL', startDate: todayNoonUtc, endDate: tomorrowUtc, totalDays: '2.0', status: 'PENDING' },
      { organizationId: orgPrimaryId, employeeId: emp1.id, leaveType: 'CASUAL', startDate: yesterdayUtc, endDate: todayNoonUtc, totalDays: '1.0', status: 'APPROVED' },
    ]);

    await db.insert(hrExpenses).values([
      { organizationId: orgPrimaryId, employeeId: emp1.id, title: 'Flight', category: 'Travel', amount: '420.50', currency: 'USD', expenseDate: todayNoonUtc, status: 'SUBMITTED' },
      { organizationId: orgPrimaryId, employeeId: emp2.id, title: 'Hotel', category: 'Travel', amount: '310.00', currency: 'EUR', expenseDate: todayNoonUtc, status: 'SUBMITTED' },
      { organizationId: orgPrimaryId, employeeId: emp1.id, title: 'Lunch', category: 'Food', amount: '50.00', currency: 'USD', expenseDate: todayNoonUtc, status: 'APPROVED' },
    ]);

    // Seed isolated data in orgOtherId to prove tenant scoping
    const [otherCust] = await db
      .insert(customers)
      .values([{ organizationId: orgOtherId, customerCode: 'OTH-C1', name: 'Other Customer', email: 'otherc1@ux2d2.test', status: 'ACTIVE' }])
      .returning();
    await db.insert(invoices).values([
      { organizationId: orgOtherId, invoiceNumber: 'OTH-INV-1', customerId: otherCust.id, status: 'SENT', totalAmount: 99999, amountDue: 99999, currency: 'USD' },
    ]);
    const [otherSup] = await db
      .insert(suppliers)
      .values([{ organizationId: orgOtherId, supplierCode: 'OTH-S1', name: 'Other Supplier', email: 'others1@ux2d2.test' }])
      .returning();
    await db.insert(supplierBills).values([
      { organizationId: orgOtherId, billNumber: 'OTH-B1', supplierId: otherSup.id, status: 'OVERDUE', totalAmount: 88888, amountDue: 88888, currency: 'USD' },
    ]);
    await db.insert(employees).values([
      { organizationId: orgOtherId, employeeCode: 'OTH-E1', firstName: 'Other', lastName: 'Emp', email: `other_${Date.now()}@ux2d2.com`, status: 'ACTIVE' },
    ]);
  });

  after(async () => {
    if (createdOrgIds.length > 0) {
      await db.delete(payments).where(inArray(payments.organizationId, createdOrgIds));
      await db.delete(invoices).where(inArray(invoices.organizationId, createdOrgIds));
      await db.delete(salesOrders).where(inArray(salesOrders.organizationId, createdOrgIds));
      await db.delete(quotations).where(inArray(quotations.organizationId, createdOrgIds));
      await db.delete(customers).where(inArray(customers.organizationId, createdOrgIds));
      await db.delete(supplierBills).where(inArray(supplierBills.organizationId, createdOrgIds));
      await db.delete(receipts).where(inArray(receipts.organizationId, createdOrgIds));
      await db.delete(purchaseOrders).where(inArray(purchaseOrders.organizationId, createdOrgIds));
      await db.delete(purchaseRequests).where(inArray(purchaseRequests.organizationId, createdOrgIds));
      await db.delete(suppliers).where(inArray(suppliers.organizationId, createdOrgIds));
      await db.delete(hrExpenses).where(inArray(hrExpenses.organizationId, createdOrgIds));
      await db.delete(leaveRequests).where(inArray(leaveRequests.organizationId, createdOrgIds));
      await db.delete(attendance).where(inArray(attendance.organizationId, createdOrgIds));
      await db.delete(employees).where(inArray(employees.organizationId, createdOrgIds));
      await db.delete(departments).where(inArray(departments.organizationId, createdOrgIds));
      await db.delete(platformAuditLogs).where(inArray(platformAuditLogs.organizationId, createdOrgIds));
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

  describe('1. Query Safety — Zero Aggregate Calls Executed for Inaccessible Sections', () => {
    it('Skips inaccessible Sales, Purchase, and HR queries under disabled module, expired workspace, and partial RBAC', async () => {
      const salesCalls = { cust: 0, quote: 0, ord: 0, inv: 0, pay: 0 };
      const salesRepo = {
        getCustomersSummary: async () => { salesCalls.cust += 1; return { totalCustomers: 1 }; },
        getQuotationsSummary: async () => { salesCalls.quote += 1; return { totalQuotations: 1, acceptedQuotations: 0, statusDistribution: {} }; },
        getOrdersSummary: async () => { salesCalls.ord += 1; return { totalOrders: 1, openOrders: 1, statusDistribution: {} }; },
        getInvoicesSummary: async () => { salesCalls.inv += 1; return { totalInvoices: 1, unpaidInvoicesCount: 1, invoicedInvoicesCount: 1, hasMixedInvoicedCurrencies: false, totalInvoicedAmount: 1, totalInvoicedByCurrency: [], hasMixedOutstandingCurrencies: false, outstandingAmount: 1, outstandingByCurrency: [] }; },
        getPaymentsSummary: async () => { salesCalls.pay += 1; return { totalPayments: 1, completedPaymentsCount: 1, hasMixedCurrencies: false, paymentsReceivedAmount: 1, paymentsReceivedByCurrency: [] }; },
      } as unknown as SalesDashboardRepository;

      const disabledSalesSvc = new SalesDashboardService(salesRepo, async () => ({
        organizationId: 'org-1',
        enforcementEnabled: true,
        workspaceAccessible: true,
        effectiveStatus: 'ACTIVE',
        modules: [{ productKey: 'ERP', moduleKey: 'sales', isEnabled: false, isAccessible: false }],
      } as MemberWorkspaceEntitlementsDto));

      // Even Owner gets module_disabled + 0 repo queries
      const disabledRes = await disabledSalesSvc.getSummary({
        organizationId: 'org-1',
        roleSlugs: ['owner'],
        permissions: [],
      });
      assert.equal(disabledRes.sections.invoices.availability, 'module_disabled');
      assert.equal(disabledRes.sections.invoices.metrics, null);
      assert.deepEqual(salesCalls, { cust: 0, quote: 0, ord: 0, inv: 0, pay: 0 });

      const partialSalesSvc = new SalesDashboardService(salesRepo, async () => ({
        organizationId: 'org-1',
        enforcementEnabled: true,
        workspaceAccessible: true,
        effectiveStatus: 'ACTIVE',
        modules: [{ productKey: 'ERP', moduleKey: 'sales', isEnabled: true, isAccessible: true }],
      } as MemberWorkspaceEntitlementsDto));

      const partialRes = await partialSalesSvc.getSummary({
        organizationId: 'org-1',
        roleSlugs: ['custom'],
        permissions: ['sales.invoice.view'],
      });
      assert.equal(partialRes.sections.customers.availability, 'permission_denied');
      assert.equal(partialRes.sections.invoices.availability, 'available');
      assert.deepEqual(salesCalls, { cust: 0, quote: 0, ord: 0, inv: 1, pay: 0 });

      const purchaseCalls = { sup: 0, req: 0, ord: 0, rec: 0, bill: 0 };
      const purchaseRepo = {
        getSuppliersSummary: async () => { purchaseCalls.sup += 1; return { totalSuppliers: 0 }; },
        getRequestsSummary: async () => { purchaseCalls.req += 1; return { totalRequests: 0, submittedRequests: 0 }; },
        getOrdersSummary: async () => { purchaseCalls.ord += 1; return { totalOrders: 0, openOrders: 0, statusDistribution: {} }; },
        getReceiptsSummary: async () => { purchaseCalls.rec += 1; return { totalReceipts: 0, confirmedReceipts: 0 }; },
        getBillsSummary: async () => { purchaseCalls.bill += 1; return { totalBills: 0, unpaidBillsCount: 0, hasMixedOutstandingCurrencies: false, outstandingPayableAmount: 0, outstandingByCurrency: [], overdueBillsCount: 0, hasMixedOverdueCurrencies: false, overduePayableAmount: 0, overdueByCurrency: [] }; },
      } as unknown as PurchaseDashboardRepository;

      const purchaseSvc = new PurchaseDashboardService(purchaseRepo, async () => ({
        organizationId: 'org-1',
        enforcementEnabled: true,
        workspaceAccessible: true,
        effectiveStatus: 'ACTIVE',
        modules: [{ productKey: 'ERP', moduleKey: 'purchase', isEnabled: true, isAccessible: true }],
      } as MemberWorkspaceEntitlementsDto));
      const pRes = await purchaseSvc.getSummary({
        organizationId: 'org-1',
        roleSlugs: ['custom'],
        permissions: ['purchase.bill.view'],
      });
      assert.equal(pRes.sections.suppliers.availability, 'permission_denied');
      assert.equal(pRes.sections.bills.availability, 'available');
      assert.deepEqual(purchaseCalls, { sup: 0, req: 0, ord: 0, rec: 0, bill: 1 });

      const hrCalls = { emp: 0, dept: 0, att: 0, leave: 0, exp: 0 };
      const hrRepo = {
        getEmployeesSummary: async () => { hrCalls.emp += 1; return { activeEmployees: 0, totalEmployees: 0, onLeaveEmployees: 0 }; },
        getDepartmentsSummary: async () => { hrCalls.dept += 1; return { totalDepartments: 0 }; },
        getTodayAttendanceSummary: async () => { hrCalls.att += 1; return { date: '2026-12-07', totalRecords: 0, presentCount: 0, absentCount: 0, halfDayCount: 0, lateCount: 0, checkedInCount: 0, statusDistribution: {} }; },
        getLeaveSummary: async () => { hrCalls.leave += 1; return { pendingLeaveRequests: 0 }; },
        getExpensesSummary: async () => { hrCalls.exp += 1; return { submittedExpensesCount: 0, hasMixedCurrencies: false, submittedExpensesAmount: 0, submittedExpensesByCurrency: [] }; },
      } as unknown as HrDashboardRepository;

      const hrSvc = new HrDashboardService(hrRepo, async () => ({
        organizationId: 'org-1',
        enforcementEnabled: true,
        workspaceAccessible: false,
        effectiveStatus: 'EXPIRED',
        modules: [{ productKey: 'ERP', moduleKey: 'hr', isEnabled: true, isAccessible: false }],
      } as MemberWorkspaceEntitlementsDto));
      const hRes = await hrSvc.getSummary({
        organizationId: 'org-1',
        roleSlugs: ['owner'],
        permissions: [],
      });
      assert.equal(hRes.sections.employees.availability, 'workspace_restricted');
      assert.deepEqual(hrCalls, { emp: 0, dept: 0, att: 0, leave: 0, exp: 0 });
    });
  });

  describe('2. Sales Summary Endpoint Accuracy, >50 Records, Multi-Currency & Isolation', () => {
    it('Aggregates >50 invoices completely, applies status rules, separates USD/INR/UNKNOWN, and enforces partial RBAC & org isolation', async () => {
      await withEnforcementFlag(true, async () => {
        const res = await fetchModuleSummary('sales', ownerToken, orgPrimaryId);
        assert.equal(res.status, 200);
        const sections = res.body.data.sections;

        assert.equal(sections.customers.metrics.totalCustomers, 2);
        assert.equal(sections.quotations.metrics.totalQuotations, 2);
        assert.equal(sections.quotations.metrics.acceptedQuotations, 1);

        // Orders: 4 total, 2 open (CONFIRMED, PROCESSING; excludes DELIVERED & CANCELLED)
        assert.equal(sections.orders.metrics.totalOrders, 4);
        assert.equal(sections.orders.metrics.openOrders, 2);

        // Invoices: 55 total (>50!)
        // Invoiced excludes DRAFT & CANCELLED => 50 USD SENT (5000) + 1 USD PAID (900) = 5900 USD; 4000 INR; 250 UNKNOWN
        assert.equal(sections.invoices.metrics.totalInvoices, 55);
        assert.equal(sections.invoices.metrics.invoicedInvoicesCount, 53);
        assert.equal(sections.invoices.metrics.unpaidInvoicesCount, 52);
        assert.equal(sections.invoices.metrics.hasMixedInvoicedCurrencies, true);
        assert.equal(sections.invoices.metrics.totalInvoicedAmount, null);
        assert.deepEqual(sections.invoices.metrics.totalInvoicedByCurrency, [
          { currency: 'INR', totalAmount: 4000, invoiceCount: 1 },
          { currency: 'UNKNOWN', totalAmount: 250, invoiceCount: 1 },
          { currency: 'USD', totalAmount: 5900, invoiceCount: 51 },
        ]);
        assert.equal(sections.invoices.metrics.hasMixedOutstandingCurrencies, true);
        assert.equal(sections.invoices.metrics.outstandingAmount, null);
        assert.deepEqual(sections.invoices.metrics.outstandingByCurrency, [
          { currency: 'INR', amountDue: 2500, invoiceCount: 1 },
          { currency: 'UNKNOWN', amountDue: 250, invoiceCount: 1 },
          { currency: 'USD', amountDue: 3000, invoiceCount: 50 },
        ]);

        // Payments: COMPLETED only (40 USD, 1500 INR; excludes FAILED & REFUNDED)
        assert.equal(sections.payments.metrics.totalPayments, 4);
        assert.equal(sections.payments.metrics.completedPaymentsCount, 2);
        assert.equal(sections.payments.metrics.hasMixedCurrencies, true);
        assert.equal(sections.payments.metrics.paymentsReceivedAmount, null);
        assert.deepEqual(sections.payments.metrics.paymentsReceivedByCurrency, [
          { currency: 'INR', amountReceived: 1500, paymentCount: 1 },
          { currency: 'USD', amountReceived: 40, paymentCount: 1 },
        ]);

        // Partial RBAC: sales.invoice.view only
        const pRes = await fetchModuleSummary('sales', partialSalesToken, orgPrimaryId);
        assert.equal(pRes.status, 200);
        assert.equal(pRes.body.data.sections.customers.availability, 'permission_denied');
        assert.equal(pRes.body.data.sections.customers.metrics, null);
        assert.equal(pRes.body.data.sections.orders.availability, 'permission_denied');
        assert.equal(pRes.body.data.sections.orders.metrics, null);
        assert.equal(pRes.body.data.sections.invoices.availability, 'available');
        assert.equal(pRes.body.data.sections.invoices.metrics.totalInvoices, 55);

        // Tenant isolation: orgOther has only 1 customer and 1 invoice (no primary bleed)
        const oRes = await fetchModuleSummary('sales', ownerToken, orgOtherId);
        assert.equal(oRes.status, 200);
        assert.equal(oRes.body.data.sections.customers.metrics.totalCustomers, 1);
        assert.equal(oRes.body.data.sections.invoices.metrics.totalInvoices, 1);
      });
    });
  });

  describe('3. Purchase Summary Endpoint Accuracy, Overdue Bills & Isolation', () => {
    it('Computes suppliers, submitted requests, open POs, confirmed receipts, and multi-currency outstanding/overdue bills', async () => {
      await withEnforcementFlag(true, async () => {
        const res = await fetchModuleSummary('purchase', ownerToken, orgPrimaryId);
        assert.equal(res.status, 200);
        const sections = res.body.data.sections;

        assert.equal(sections.suppliers.metrics.totalSuppliers, 1);
        assert.equal(sections.requests.metrics.totalRequests, 2);
        assert.equal(sections.requests.metrics.submittedRequests, 1);
        assert.equal(sections.orders.metrics.totalOrders, 4);
        assert.equal(sections.orders.metrics.openOrders, 2);
        assert.equal(sections.receipts.metrics.totalReceipts, 2);
        assert.equal(sections.receipts.metrics.confirmedReceipts, 1);

        // Bills: 5 total, 3 unpaid (RECEIVED + OVERDUE; DRAFT & CANCELLED excluded)
        // Outstanding: USD 400 + 250 = 650 (2 bills), INR 3000 (1 bill)
        // Overdue: USD 250 (RECEIVED past due, 1 bill), INR 3000 (OVERDUE, 1 bill)
        assert.equal(sections.bills.metrics.totalBills, 5);
        assert.equal(sections.bills.metrics.unpaidBillsCount, 3);
        assert.deepEqual(sections.bills.metrics.outstandingByCurrency, [
          { currency: 'INR', amountDue: 3000, billCount: 1 },
          { currency: 'USD', amountDue: 650, billCount: 2 },
        ]);
        assert.equal(sections.bills.metrics.overdueBillsCount, 2);
        assert.deepEqual(sections.bills.metrics.overdueByCurrency, [
          { currency: 'INR', amountDue: 3000, billCount: 1 },
          { currency: 'USD', amountDue: 250, billCount: 1 },
        ]);

        // Partial RBAC: purchase.bill.view only
        const pRes = await fetchModuleSummary('purchase', partialPurchaseToken, orgPrimaryId);
        assert.equal(pRes.status, 200);
        assert.equal(pRes.body.data.sections.suppliers.availability, 'permission_denied');
        assert.equal(pRes.body.data.sections.suppliers.metrics, null);
        assert.equal(pRes.body.data.sections.bills.availability, 'available');
        assert.equal(pRes.body.data.sections.bills.metrics.unpaidBillsCount, 3);

        // Tenant isolation
        const oRes = await fetchModuleSummary('purchase', ownerToken, orgOtherId);
        assert.equal(oRes.status, 200);
        assert.equal(oRes.body.data.sections.bills.metrics.totalBills, 1);
      });
    });
  });

  describe('4. HR Summary Endpoint Accuracy, Today Attendance Bounds, Privacy & Isolation', () => {
    it('Aggregates active/total employees, today-only UTC attendance, pending leave, multi-currency expenses, and leaks zero salary data', async () => {
      await withEnforcementFlag(true, async () => {
        const res = await fetchModuleSummary('hr', ownerToken, orgPrimaryId);
        assert.equal(res.status, 200);
        assertNoSensitiveHrData(res.body);
        const sections = res.body.data.sections;

        assert.equal(sections.employees.metrics.totalEmployees, 3);
        assert.equal(sections.employees.metrics.activeEmployees, 1);
        assert.equal(sections.employees.metrics.onLeaveEmployees, 1);
        assert.equal(sections.departments.metrics.totalDepartments, 1);

        // Today attendance excludes yesterday/tomorrow rows -> 2 today records (1 PRESENT, 1 ABSENT)
        assert.equal(sections.attendance.metrics.totalRecords, 2);
        assert.equal(sections.attendance.metrics.presentCount, 1);
        assert.equal(sections.attendance.metrics.absentCount, 1);
        assert.equal(sections.attendance.metrics.checkedInCount, 1);

        assert.equal(sections.leave.metrics.pendingLeaveRequests, 1);
        assert.equal(sections.expenses.metrics.submittedExpensesCount, 2);
        assert.equal(sections.expenses.metrics.hasMixedCurrencies, true);
        assert.equal(sections.expenses.metrics.submittedExpensesAmount, null);
        assert.deepEqual(sections.expenses.metrics.submittedExpensesByCurrency, [
          { currency: 'EUR', amount: 310, count: 1 },
          { currency: 'USD', amount: 420.5, count: 1 },
        ]);

        // Partial RBAC: hr.attendance.view + hr.leave.view only
        const pRes = await fetchModuleSummary('hr', partialHrToken, orgPrimaryId);
        assert.equal(pRes.status, 200);
        assert.equal(pRes.body.data.sections.employees.availability, 'permission_denied');
        assert.equal(pRes.body.data.sections.employees.metrics, null);
        assert.equal(pRes.body.data.sections.expenses.availability, 'permission_denied');
        assert.equal(pRes.body.data.sections.attendance.availability, 'available');
        assert.equal(pRes.body.data.sections.leave.availability, 'available');

        // Tenant isolation
        const oRes = await fetchModuleSummary('hr', ownerToken, orgOtherId);
        assert.equal(oRes.status, 200);
        assert.equal(oRes.body.data.sections.employees.metrics.totalEmployees, 1);
      });
    });
  });

  describe('5. Common Subscription, Module Entitlement & Unauthorized Enforcement', () => {
    it('Blocks expired subscription, disabled module (even Owner), corrupt entitlement, suspended org, and unauthorized users', async () => {
      await withEnforcementFlag(true, async () => {
        for (const mod of ['sales', 'purchase', 'hr'] as const) {
          const expRes = await fetchModuleSummary(mod, ownerToken, orgExpiredId);
          assert.equal(expRes.status, 403, `Expected 403 expired for ${mod}`);

          const disRes = await fetchModuleSummary(mod, ownerToken, orgDisabledId);
          assert.equal(disRes.status, 403, `Expected 403 module_disabled for ${mod}`);

          const corRes = await fetchModuleSummary(mod, ownerToken, orgCorruptId);
          assert.equal(corRes.status, 500, `Expected 500 corrupt entitlement for ${mod}`);

          const suspRes = await fetchModuleSummary(mod, ownerToken, orgSuspendedId);
          assert.equal(suspRes.status, 403, `Expected 403 suspended org for ${mod}`);

          const zeroPermRes = await fetchModuleSummary(mod, zeroPermToken, orgPrimaryId);
          assert.equal(zeroPermRes.status, 403, `Expected 403 for zero-permission member on ${mod}`);

          const poRes = await fetchModuleSummary(mod, platformOwnerToken, orgPrimaryId);
          assert.equal(poRes.status, 403, `Expected 403 for non-member platform owner on ${mod}`);

          const foreignRes = await fetchModuleSummary(mod, zeroPermToken, orgOtherId);
          assert.equal(foreignRes.status, 403, `Expected 403 for foreign org header on ${mod}`);

          const unauthRes = await fetch(`${baseUrl}/api/v1/${mod}/dashboard/summary`, {
            headers: { 'x-organization-id': orgPrimaryId },
          });
          assert.equal(unauthRes.status, 401, `Expected 401 unauthenticated for ${mod}`);
        }
      });
    });
  });
});
