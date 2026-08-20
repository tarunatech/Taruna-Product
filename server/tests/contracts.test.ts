import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  StandardErrorCode,
  PLATFORM_PERMISSIONS,
  MODULE_PERMISSION_TEMPLATES,
  STANDARD_DOMAIN_EVENTS,
  DomainEventEnvelope,
  AuditLogEntry,
  ModuleManifest,
} from '../src/platform/contracts';

describe('Platform Contracts Verification', () => {
  it('should have valid API error codes defined', () => {
    assert.equal(StandardErrorCode.BAD_REQUEST, 'BAD_REQUEST');
    assert.equal(StandardErrorCode.UNAUTHORIZED, 'UNAUTHORIZED');
    assert.equal(StandardErrorCode.FORBIDDEN, 'FORBIDDEN');
    assert.equal(StandardErrorCode.RESOURCE_NOT_FOUND, 'RESOURCE_NOT_FOUND');
    assert.equal(StandardErrorCode.CONFLICT, 'CONFLICT');
    assert.equal(StandardErrorCode.VALIDATION_ERROR, 'VALIDATION_ERROR');
  });

  it('should define standardized platform and module permissions', () => {
    assert.equal(PLATFORM_PERMISSIONS.ORGANIZATION_VIEW, 'platform.organization.view');
    assert.equal(MODULE_PERMISSION_TEMPLATES.SALES_ORDER_CREATE, 'sales.order.create');
    assert.equal(MODULE_PERMISSION_TEMPLATES.INVENTORY_STOCK_VIEW, 'inventory.stock.view');
    assert.equal(MODULE_PERMISSION_TEMPLATES.CRM_LEAD_CREATE, 'crm.lead.create');
  });

  it('should define standard domain event names', () => {
    assert.equal(STANDARD_DOMAIN_EVENTS.SALES_ORDER_CREATED, 'sales.order.created');
    assert.equal(STANDARD_DOMAIN_EVENTS.INVENTORY_STOCK_UPDATED, 'inventory.stock.updated');
    assert.equal(STANDARD_DOMAIN_EVENTS.INVOICE_CREATED, 'invoice.created');
  });

  it('should validate type compatibility for event envelopes', () => {
    const sampleEnvelope: DomainEventEnvelope<{ orderId: string }> = {
      id: 'evt_123',
      event: 'sales.order.created',
      version: 1,
      organizationId: 'org_123',
      actorId: 'usr_456',
      timestamp: new Date().toISOString(),
      idempotencyKey: 'sales_order_123',
      data: { orderId: 'SO-1001' },
    };
    assert.equal(sampleEnvelope.event, 'sales.order.created');
    assert.equal(sampleEnvelope.version, 1);
  });

  it('should validate audit log entry contract structure', () => {
    const auditEntry: AuditLogEntry = {
      organizationId: 'org_123',
      actorId: 'usr_456',
      action: 'APPROVE',
      module: 'sales',
      entityType: 'sales_order',
      entityId: 'so_123',
    };
    assert.equal(auditEntry.action, 'APPROVE');
  });

  it('should validate module manifest structure', () => {
    const manifest: ModuleManifest = {
      name: 'sales',
      displayName: 'Sales',
      version: '1.0.0',
      type: 'module',
      description: 'Sales Order Management',
      author: 'Sales Team',
      dependencies: ['crm', 'inventory'],
      compatibility: {
        platformVersion: '>=1.0.0',
      },
    };
    assert.equal(manifest.name, 'sales');
    assert.ok(manifest.dependencies.includes('crm'));
  });
});
