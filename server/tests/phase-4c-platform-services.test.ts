import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'http';
import { createApp } from '../src/app';
import { platformAuditService } from '../src/platform/services/audit/audit.service';
import { platformSequenceService } from '../src/platform/services/sequence/sequence.service';
import { platformSettingsService } from '../src/platform/services/settings/settings.service';
import { platformNotificationService } from '../src/platform/services/notifications/notification.service';
import { platformAttachmentService } from '../src/platform/services/attachments/attachment.service';
import { platformActivityService } from '../src/platform/services/activities/activity.service';
import { ModuleRegistry } from '../src/platform/modules/registry/moduleRegistry';
import { createModuleContext } from '../src/platform/modules/bootstrap/moduleBootstrap';
import { initPlatformTables } from '../src/database/initPlatformTables';

describe('Phase 4C — Platform Services Tests', () => {
  let server: Server;
  let baseUrl: string;

  let testOrgAId: string;
  let testOrgBId: string;
  let testUserAId: string;
  let testUserBId: string;

  let userAToken: string;
  let userBToken: string;

  before(async () => {
    await initPlatformTables();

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

    // 1. Create User A via register + login
    const userAEmail = `svc_admin_a_${Date.now()}@test.com`;
    const regResA = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: userAEmail,
        password: 'Password123!',
        firstName: 'Platform',
        lastName: 'Admin',
      }),
    });
    const regDataA = (await regResA.json()) as any;
    testUserAId = regDataA.data.id;

    const loginResA = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: userAEmail, password: 'Password123!' }),
    });
    const loginDataA = (await loginResA.json()) as any;
    userAToken = loginDataA.data.accessToken;

    // 2. Create User B via register + login
    const userBEmail = `svc_tenant_b_${Date.now()}@test.com`;
    const regResB = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: userBEmail,
        password: 'Password123!',
        firstName: 'Tenant',
        lastName: 'Beta',
      }),
    });
    const regDataB = (await regResB.json()) as any;
    testUserBId = regDataB.data.id;

    const loginResB = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: userBEmail, password: 'Password123!' }),
    });
    const loginDataB = (await loginResB.json()) as any;
    userBToken = loginDataB.data.accessToken;

    // 3. Create Org A (User A is Owner)
    const orgResA = await fetch(`${baseUrl}/api/v1/organizations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userAToken}`,
      },
      body: JSON.stringify({ name: 'Services Corp Alpha' }),
    });
    const orgDataA = (await orgResA.json()) as any;
    testOrgAId = orgDataA.data.id;

    // 4. Create Org B (User B is Owner)
    const orgResB = await fetch(`${baseUrl}/api/v1/organizations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userBToken}`,
      },
      body: JSON.stringify({ name: 'Services Corp Beta' }),
    });
    const orgDataB = (await orgResB.json()) as any;
    testOrgBId = orgDataB.data.id;
  });

  after(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 1. Sequence / Numbering Service Tests
  // ─────────────────────────────────────────────────────────────────────────────
  describe('1. Sequence / Numbering Service', () => {
    it('should generate sequential document numbers with custom prefix and padding', async () => {
      const num1 = await platformSequenceService.next({
        organizationId: testOrgAId,
        key: 'sales.order',
        prefix: 'SO-',
        padding: 5,
      });

      const num2 = await platformSequenceService.next({
        organizationId: testOrgAId,
        key: 'sales.order',
        prefix: 'SO-',
        padding: 5,
      });

      assert.equal(num1, 'SO-00001');
      assert.equal(num2, 'SO-00002');
    });

    it('should handle concurrent sequence generation atomically with zero duplicates', async () => {
      const promises = Array.from({ length: 10 }).map(() =>
        platformSequenceService.next({
          organizationId: testOrgAId,
          key: 'quotation',
          prefix: 'QT-',
          padding: 4,
        })
      );

      const generatedNumbers = await Promise.all(promises);
      const uniqueNumbers = new Set(generatedNumbers);

      assert.equal(uniqueNumbers.size, 10);
      assert.ok(uniqueNumbers.has('QT-0001'));
      assert.ok(uniqueNumbers.has('QT-0010'));
    });

    it('should maintain independent sequences across different tenants', async () => {
      const numA = await platformSequenceService.next({
        organizationId: testOrgAId,
        key: 'invoice',
        prefix: 'INV-',
        padding: 5,
      });

      const numB = await platformSequenceService.next({
        organizationId: testOrgBId,
        key: 'invoice',
        prefix: 'INV-',
        padding: 5,
      });

      assert.equal(numA, 'INV-00001');
      assert.equal(numB, 'INV-00001');
    });

    it('should preview and configure sequence parameters', async () => {
      await platformSequenceService.configure(testOrgAId, 'custom.seq', {
        prefix: 'CUST-',
        nextNumber: 100,
        padding: 6,
      });

      const preview = await platformSequenceService.preview(testOrgAId, 'custom.seq');
      assert.equal(preview, 'CUST-000100');

      const nextNum = await platformSequenceService.next({
        organizationId: testOrgAId,
        key: 'custom.seq',
      });
      assert.equal(nextNum, 'CUST-000100');
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 2. Audit Log Service Tests
  // ─────────────────────────────────────────────────────────────────────────────
  describe('2. Audit Log Service', () => {
    it('should log audit entries and retrieve entity history', async () => {
      await platformAuditService.log({
        organizationId: testOrgAId,
        action: 'CREATE',
        module: 'crm',
        entityType: 'customer',
        entityId: 'cust_101',
        newValues: { name: 'Acme Corp', tier: 'GOLD' },
        correlationId: 'req_audit_test_1',
      });

      await platformAuditService.log({
        organizationId: testOrgAId,
        action: 'UPDATE',
        module: 'crm',
        entityType: 'customer',
        entityId: 'cust_101',
        oldValues: { tier: 'GOLD' },
        newValues: { tier: 'PLATINUM' },
        correlationId: 'req_audit_test_2',
      });

      const history = await platformAuditService.getEntityHistory(
        testOrgAId,
        'customer',
        'cust_101'
      );

      assert.equal(history.length, 2);
      assert.equal(history[0].action, 'UPDATE');
      assert.equal(history[1].action, 'CREATE');
      assert.equal(history[0].correlationId, 'req_audit_test_2');
    });

    it('should enforce multi-tenant isolation on audit logs', async () => {
      await platformAuditService.log({
        organizationId: testOrgAId,
        action: 'CREATE',
        module: 'sales',
        entityType: 'order',
        entityId: 'ord_999',
      });

      const listA = await platformAuditService.list(testOrgAId, { entityType: 'order' });
      const listB = await platformAuditService.list(testOrgBId, { entityType: 'order' });

      assert.equal(listA.items.length, 1);
      assert.equal(listB.items.length, 0);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 3. Organization Settings Service Tests
  // ─────────────────────────────────────────────────────────────────────────────
  describe('3. Organization Settings Service', () => {
    it('should set and get organization-scoped settings with default fallback', async () => {
      const defaultVal = await platformSettingsService.get(
        testOrgAId,
        'timezone',
        'UTC'
      );
      assert.equal(defaultVal, 'UTC');

      await platformSettingsService.set(
        testOrgAId,
        'system',
        'currency',
        'INR'
      );

      const savedCurrency = await platformSettingsService.get(testOrgAId, 'currency');
      assert.equal(savedCurrency, 'INR');

      // Org B should still return default
      const orgBCurrency = await platformSettingsService.get(testOrgBId, 'currency', 'USD');
      assert.equal(orgBCurrency, 'USD');
    });

    it('should retrieve module-specific and all organization settings', async () => {
      await platformSettingsService.set(testOrgAId, 'sales', 'defaultTax', 18);
      await platformSettingsService.set(testOrgAId, 'sales', 'discountAllowed', true);

      const salesSettings = await platformSettingsService.getModuleSettings(testOrgAId, 'sales');
      assert.deepEqual(salesSettings, {
        defaultTax: 18,
        discountAllowed: true,
      });

      const allSettings = await platformSettingsService.getAll(testOrgAId);
      assert.equal(allSettings.currency, 'INR');
      assert.equal(allSettings.defaultTax, 18);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 4. Notification Service Tests
  // ─────────────────────────────────────────────────────────────────────────────
  describe('4. Notification Service', () => {
    it('should create notifications, track unread counts, and mark as read', async () => {
      const notif1 = await platformNotificationService.create({
        organizationId: testOrgAId,
        recipientUserId: testUserAId,
        title: 'Order Confirmed',
        body: 'Sales order SO-00001 has been confirmed',
        type: 'sales.order.confirmed',
      });

      const notif2 = await platformNotificationService.create({
        organizationId: testOrgAId,
        recipientUserId: testUserAId,
        title: 'Payment Received',
        body: 'Invoice INV-00001 paid in full',
        type: 'invoice.paid',
      });

      let unreadCount = await platformNotificationService.getUnreadCount(
        testOrgAId,
        testUserAId
      );
      assert.equal(unreadCount, 2);

      // Mark first as read
      const markSuccess = await platformNotificationService.markAsRead(
        notif1.id,
        testOrgAId,
        testUserAId
      );
      assert.equal(markSuccess, true);

      unreadCount = await platformNotificationService.getUnreadCount(
        testOrgAId,
        testUserAId
      );
      assert.equal(unreadCount, 1);

      // Mark all as read
      const updatedCount = await platformNotificationService.markAllAsRead(
        testOrgAId,
        testUserAId
      );
      assert.equal(updatedCount, 1);

      unreadCount = await platformNotificationService.getUnreadCount(
        testOrgAId,
        testUserAId
      );
      assert.equal(unreadCount, 0);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 5. Attachment & Storage Service Tests
  // ─────────────────────────────────────────────────────────────────────────────
  describe('5. Attachment & Storage Service', () => {
    it('should upload, retrieve metadata, list by entity, download, and delete attachments', async () => {
      const fileBuffer = Buffer.from('PDF Content for Purchase Contract', 'utf-8');

      const attachment = await platformAttachmentService.upload({
        organizationId: testOrgAId,
        module: 'sales',
        entityType: 'order',
        entityId: 'so_1001',
        filename: 'contract.pdf',
        mimeType: 'application/pdf',
        buffer: fileBuffer,
      });

      assert.ok(attachment.id);
      assert.equal(attachment.filename, 'contract.pdf');
      assert.equal(attachment.sizeBytes, fileBuffer.length);

      // List by entity
      const list = await platformAttachmentService.listByEntity(
        testOrgAId,
        'order',
        'so_1001'
      );
      assert.equal(list.length, 1);
      assert.equal(list[0].id, attachment.id);

      // Download
      const downloaded = await platformAttachmentService.download(
        attachment.id,
        testOrgAId
      );
      assert.equal(downloaded.buffer.toString('utf-8'), 'PDF Content for Purchase Contract');

      // Delete
      const deleted = await platformAttachmentService.delete(
        attachment.id,
        testOrgAId
      );
      assert.equal(deleted, true);

      const remaining = await platformAttachmentService.getById(
        attachment.id,
        testOrgAId
      );
      assert.equal(remaining, null);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 6. Activity / Timeline Service Tests
  // ─────────────────────────────────────────────────────────────────────────────
  describe('6. Activity / Timeline Service', () => {
    it('should record entity activities and retrieve chronological timelines', async () => {
      await platformActivityService.record({
        organizationId: testOrgAId,
        module: 'crm',
        entityType: 'lead',
        entityId: 'lead_500',
        activityType: 'CALL',
        title: 'Initial Discovery Call',
        description: 'Customer discussed requirements for 500 licenses',
      });

      await platformActivityService.record({
        organizationId: testOrgAId,
        module: 'crm',
        entityType: 'lead',
        entityId: 'lead_500',
        activityType: 'MEETING',
        title: 'Product Demo Presentation',
        description: 'Demonstrated ERP Sales & Inventory modules',
      });

      const timeline = await platformActivityService.getEntityTimeline(
        testOrgAId,
        'lead',
        'lead_500'
      );

      assert.equal(timeline.length, 2);
      assert.equal(timeline[0].title, 'Product Demo Presentation');
      assert.equal(timeline[1].title, 'Initial Discovery Call');
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 7. ModuleContext Integration Tests
  // ─────────────────────────────────────────────────────────────────────────────
  describe('7. ModuleContext Integration', () => {
    it('should provide all platform services to modules via context.services', async () => {
      const registry = new ModuleRegistry();
      let injectedServices: any = null;

      registry.register({
        id: 'crm',
        name: 'CRM',
        version: '1.0.0',
        initialize: async (context) => {
          injectedServices = context.services;
        },
      });

      const context = createModuleContext(registry);
      await registry.initializeAll(context);

      assert.ok(injectedServices);
      assert.ok(injectedServices.audit);
      assert.ok(injectedServices.sequence);
      assert.ok(injectedServices.settings);
      assert.ok(injectedServices.notifications);
      assert.ok(injectedServices.attachments);
      assert.ok(injectedServices.activities);

      assert.equal(typeof injectedServices.sequence.next, 'function');
      assert.equal(typeof injectedServices.audit.log, 'function');
      assert.equal(typeof injectedServices.settings.get, 'function');
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 8. Platform Services HTTP API Endpoints
  // ─────────────────────────────────────────────────────────────────────────────
  describe('8. Platform Services HTTP API Endpoints', () => {
    it('GET /api/v1/platform/settings should list organization settings', async () => {
      const res = await fetch(`${baseUrl}/api/v1/platform/settings`, {
        headers: {
          Authorization: `Bearer ${userAToken}`,
          'X-Organization-ID': testOrgAId,
        },
      });

      assert.equal(res.status, 200);
      const data = (await res.json()) as any;
      assert.equal(data.success, true);
      assert.equal(data.data.currency, 'INR');
    });

    it('PUT /api/v1/platform/settings/:key should update a setting', async () => {
      const res = await fetch(`${baseUrl}/api/v1/platform/settings/companyName`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userAToken}`,
          'X-Organization-ID': testOrgAId,
        },
        body: JSON.stringify({
          module: 'system',
          value: 'Acme Global Ltd',
        }),
      });

      assert.equal(res.status, 200);
      const data = (await res.json()) as any;
      assert.equal(data.success, true);
      assert.equal(data.data.value, 'Acme Global Ltd');
    });

    it('GET /api/v1/platform/audit-logs should return paginated audit logs', async () => {
      const res = await fetch(`${baseUrl}/api/v1/platform/audit-logs`, {
        headers: {
          Authorization: `Bearer ${userAToken}`,
          'X-Organization-ID': testOrgAId,
        },
      });

      assert.equal(res.status, 200);
      const data = (await res.json()) as any;
      assert.equal(data.success, true);
      assert.ok(Array.isArray(data.data));
    });

    it('GET /api/v1/platform/activities should return paginated activities', async () => {
      const res = await fetch(`${baseUrl}/api/v1/platform/activities`, {
        headers: {
          Authorization: `Bearer ${userAToken}`,
          'X-Organization-ID': testOrgAId,
        },
      });

      assert.equal(res.status, 200);
      const data = (await res.json()) as any;
      assert.equal(data.success, true);
      assert.ok(Array.isArray(data.data));
    });
  });
});
