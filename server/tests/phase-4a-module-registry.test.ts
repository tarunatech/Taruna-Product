import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'http';
import { createApp } from '../src/app';
import {
  ModuleRegistry,
  platformModuleRegistry,
} from '../src/platform/modules/registry/moduleRegistry';
import {
  PlatformModule,
  ModuleContext,
} from '../src/platform/modules/contracts/module.types';
import {
  ModuleAlreadyRegisteredError,
  ModuleValidationError,
  ModuleDependencyError,
  ModuleCircularDependencyError,
  ModuleInitializationError,
} from '../src/platform/modules/errors/moduleErrors';
import { DependencyResolver } from '../src/platform/modules/lifecycle/dependencyResolver';
import { createModuleContext } from '../src/platform/modules/bootstrap/moduleBootstrap';
import { PermissionRegistry } from '../src/platform/rbac/permissionRegistry';

describe('Phase 4A — Module Registry & Lifecycle System Tests', () => {
  let server: Server;
  let baseUrl: string;
  let authToken: string;
  let orgId: string;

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

    // Create a test user & organization for HTTP API tests
    const userEmail = `module_tester_${Date.now()}@tarunaerp.com`;
    const regRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: userEmail,
        password: 'Password123!',
        firstName: 'Module',
        lastName: 'Admin',
      }),
    });
    const regJson = (await regRes.json()) as any;
    assert.equal(regRes.status, 201);

    const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: userEmail,
        password: 'Password123!',
      }),
    });
    const loginJson = (await loginRes.json()) as any;
    assert.equal(loginRes.status, 200);
    authToken = loginJson.data.accessToken;

    const orgRes = await fetch(`${baseUrl}/api/v1/organizations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ name: 'Module Test Org' }),
    });
    const orgJson = (await orgRes.json()) as any;
    assert.equal(orgRes.status, 201);
    orgId = orgJson.data.id;
  });

  after(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 1. Module Registration & Inspection
  // ─────────────────────────────────────────────────────────────────────────────
  describe('1. Module Registration & Inspection', () => {
    let registry: ModuleRegistry;

    beforeEach(() => {
      registry = new ModuleRegistry();
    });

    it('should register a valid platform module and set state to REGISTERED', () => {
      const sampleModule: PlatformModule = {
        id: 'crm',
        name: 'Customer Relationship Management',
        version: '1.0.0',
        description: 'Leads, Opportunities, and Contacts',
      };

      registry.register(sampleModule);

      assert.equal(registry.has('crm'), true);
      assert.equal(registry.getStatus('crm'), 'REGISTERED');

      const retrieved = registry.get('crm');
      assert.ok(retrieved);
      assert.equal(retrieved?.id, 'crm');
      assert.equal(retrieved?.name, 'Customer Relationship Management');
    });

    it('should list all registered modules with metadata', () => {
      registry.register({
        id: 'crm',
        name: 'CRM',
        version: '1.0.0',
      });
      registry.register({
        id: 'sales',
        name: 'Sales',
        version: '1.2.0',
        dependencies: ['crm'],
      });

      const list = registry.list();
      assert.equal(list.length, 2);
      assert.equal(list[0].id, 'crm');
      assert.equal(list[1].id, 'sales');
      assert.deepEqual(list[1].dependencies, ['crm']);
    });

    it('should reject duplicate module registration with ModuleAlreadyRegisteredError', () => {
      const mod: PlatformModule = {
        id: 'sales',
        name: 'Sales Module',
        version: '1.0.0',
      };

      registry.register(mod);

      assert.throws(
        () => registry.register(mod),
        (err: any) => {
          assert.ok(err instanceof ModuleAlreadyRegisteredError);
          assert.ok(err.message.includes('Module "sales" is already registered'));
          return true;
        }
      );
    });

    it('should unregister a module cleanly', () => {
      registry.register({
        id: 'inventory',
        name: 'Inventory',
        version: '1.0.0',
      });

      assert.equal(registry.has('inventory'), true);
      const unregResult = registry.unregister('inventory');
      assert.equal(unregResult, true);
      assert.equal(registry.has('inventory'), false);
      assert.equal(registry.getStatus('inventory'), undefined);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 2. Module Contract Validation
  // ─────────────────────────────────────────────────────────────────────────────
  describe('2. Module Contract Validation', () => {
    let registry: ModuleRegistry;

    beforeEach(() => {
      registry = new ModuleRegistry();
    });

    it('should reject invalid module IDs (uppercase, spaces, special characters)', () => {
      const invalidIds = ['Sales', 'sales module', 'sales/orders', '123_sales', 'SALES_MGMT', ''];

      for (const id of invalidIds) {
        assert.throws(
          () =>
            registry.register({
              id,
              name: 'Invalid ID Test',
              version: '1.0.0',
            }),
          (err: any) => {
            assert.ok(err instanceof ModuleValidationError);
            return true;
          }
        );
      }
    });

    it('should reject module with missing or blank name', () => {
      assert.throws(
        () =>
          registry.register({
            id: 'pos',
            name: '',
            version: '1.0.0',
          }),
        (err: any) => {
          assert.ok(err instanceof ModuleValidationError);
          assert.ok(err.message.includes('must have a valid non-empty name'));
          return true;
        }
      );
    });

    it('should reject module with missing or blank version', () => {
      assert.throws(
        () =>
          registry.register({
            id: 'pos',
            name: 'Point of Sale',
            version: '',
          }),
        (err: any) => {
          assert.ok(err instanceof ModuleValidationError);
          assert.ok(err.message.includes('must have a valid non-empty version'));
          return true;
        }
      );
    });

    it('should reject module with malformed dependency list', () => {
      assert.throws(
        () =>
          registry.register({
            id: 'pos',
            name: 'Point of Sale',
            version: '1.0.0',
            dependencies: ['INVALID_DEP_NAME!'],
          }),
        (err: any) => {
          assert.ok(err instanceof ModuleValidationError);
          assert.ok(err.message.includes('invalid dependency ID'));
          return true;
        }
      );
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 3. Module Dependencies & Topological Resolution
  // ─────────────────────────────────────────────────────────────────────────────
  describe('3. Module Dependencies & Topological Ordering', () => {
    let registry: ModuleRegistry;

    beforeEach(() => {
      registry = new ModuleRegistry();
    });

    it('should resolve initialization order where dependencies initialize before dependents', () => {
      // Setup: manufacturing -> inventory -> core_master
      //        sales -> crm
      registry.register({ id: 'manufacturing', name: 'Mfg', version: '1.0.0', dependencies: ['inventory'] });
      registry.register({ id: 'inventory', name: 'Inv', version: '1.0.0', dependencies: ['core_master'] });
      registry.register({ id: 'core_master', name: 'Master', version: '1.0.0' });
      registry.register({ id: 'sales', name: 'Sales', version: '1.0.0', dependencies: ['crm'] });
      registry.register({ id: 'crm', name: 'CRM', version: '1.0.0' });

      const order = registry.getInitializationOrder();

      // core_master must precede inventory
      assert.ok(order.indexOf('core_master') < order.indexOf('inventory'));
      // inventory must precede manufacturing
      assert.ok(order.indexOf('inventory') < order.indexOf('manufacturing'));
      // crm must precede sales
      assert.ok(order.indexOf('crm') < order.indexOf('sales'));
    });

    it('should fail with ModuleDependencyError if a required dependency is missing', () => {
      registry.register({
        id: 'sales',
        name: 'Sales',
        version: '1.0.0',
        dependencies: ['crm'], // crm is NOT registered
      });

      assert.throws(
        () => registry.getInitializationOrder(),
        (err: any) => {
          assert.ok(err instanceof ModuleDependencyError);
          assert.ok(err.message.includes('Module "sales" requires module "crm"'));
          return true;
        }
      );
    });

    it('should detect simple circular dependencies and fail with ModuleCircularDependencyError', () => {
      // A -> B -> A
      registry.register({ id: 'module_a', name: 'A', version: '1.0.0', dependencies: ['module_b'] });
      registry.register({ id: 'module_b', name: 'B', version: '1.0.0', dependencies: ['module_a'] });

      assert.throws(
        () => registry.getInitializationOrder(),
        (err: any) => {
          assert.ok(err instanceof ModuleCircularDependencyError);
          assert.ok(err.message.includes('Circular module dependency detected:'));
          return true;
        }
      );
    });

    it('should detect complex multi-module circular dependencies (A -> B -> C -> D -> A)', () => {
      registry.register({ id: 'crm', name: 'CRM', version: '1.0.0', dependencies: ['sales'] });
      registry.register({ id: 'sales', name: 'Sales', version: '1.0.0', dependencies: ['inventory'] });
      registry.register({ id: 'inventory', name: 'Inventory', version: '1.0.0', dependencies: ['accounting'] });
      registry.register({ id: 'accounting', name: 'Accounting', version: '1.0.0', dependencies: ['crm'] });

      assert.throws(
        () => registry.getInitializationOrder(),
        (err: any) => {
          assert.ok(err instanceof ModuleCircularDependencyError);
          assert.ok(err.message.includes('Circular module dependency detected:'));
          return true;
        }
      );
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 4. Module Lifecycle Execution & State Transitions
  // ─────────────────────────────────────────────────────────────────────────────
  describe('4. Module Lifecycle Execution & State Transitions', () => {
    let registry: ModuleRegistry;
    let context: ModuleContext;

    beforeEach(() => {
      registry = new ModuleRegistry();
      context = createModuleContext(registry);
    });

    it('should transition modules from REGISTERED -> INITIALIZING -> READY in dependency order', async () => {
      const initSequence: string[] = [];

      registry.register({
        id: 'crm',
        name: 'CRM',
        version: '1.0.0',
        initialize: async () => {
          initSequence.push('crm');
        },
      });

      registry.register({
        id: 'sales',
        name: 'Sales',
        version: '1.0.0',
        dependencies: ['crm'],
        initialize: async () => {
          initSequence.push('sales');
        },
      });

      assert.equal(registry.getStatus('crm'), 'REGISTERED');
      assert.equal(registry.getStatus('sales'), 'REGISTERED');

      await registry.initializeAll(context);

      assert.deepEqual(initSequence, ['crm', 'sales']);
      assert.equal(registry.getStatus('crm'), 'READY');
      assert.equal(registry.getStatus('sales'), 'READY');
    });

    it('should mark module as FAILED and throw ModuleInitializationError if initialize hook fails', async () => {
      registry.register({
        id: 'faulty',
        name: 'Faulty Module',
        version: '1.0.0',
        initialize: async () => {
          throw new Error('Database connection failed for module');
        },
      });

      await assert.rejects(
        async () => {
          await registry.initializeAll(context);
        },
        (err: any) => {
          assert.ok(err instanceof ModuleInitializationError);
          assert.ok(err.message.includes('Failed to initialize module "faulty"'));
          return true;
        }
      );

      assert.equal(registry.getStatus('faulty'), 'FAILED');
      const statuses = registry.listStatuses();
      const faultyStatus = statuses.find((s) => s.id === 'faulty');
      assert.equal(faultyStatus?.status, 'FAILED');
      assert.ok(faultyStatus?.error?.includes('Database connection failed'));
    });

    it('should gracefully shut down modules in reverse dependency order', async () => {
      const shutdownSequence: string[] = [];

      registry.register({
        id: 'database_layer',
        name: 'DB Layer',
        version: '1.0.0',
        initialize: async () => {},
        shutdown: async () => {
          shutdownSequence.push('database_layer');
        },
      });

      registry.register({
        id: 'business_service',
        name: 'Business Service',
        version: '1.0.0',
        dependencies: ['database_layer'],
        initialize: async () => {},
        shutdown: async () => {
          shutdownSequence.push('business_service');
        },
      });

      await registry.initializeAll(context);
      assert.equal(registry.getStatus('database_layer'), 'READY');
      assert.equal(registry.getStatus('business_service'), 'READY');

      await registry.shutdownAll(context);

      // Dependents must shut down before dependencies
      assert.deepEqual(shutdownSequence, ['business_service', 'database_layer']);
      assert.equal(registry.getStatus('database_layer'), 'STOPPED');
      assert.equal(registry.getStatus('business_service'), 'STOPPED');
    });

    it('should handle shutdown hook failure safely and continue shutting down other modules', async () => {
      const shutdownSequence: string[] = [];

      registry.register({
        id: 'mod_1',
        name: 'Module 1',
        version: '1.0.0',
        shutdown: async () => {
          shutdownSequence.push('mod_1');
        },
      });

      registry.register({
        id: 'mod_faulty_shutdown',
        name: 'Faulty Shutdown',
        version: '1.0.0',
        shutdown: async () => {
          throw new Error('Error during shutdown hook');
        },
      });

      registry.register({
        id: 'mod_2',
        name: 'Module 2',
        version: '1.0.0',
        shutdown: async () => {
          shutdownSequence.push('mod_2');
        },
      });

      await registry.initializeAll(context);
      await registry.shutdownAll(context);

      assert.ok(shutdownSequence.includes('mod_1'));
      assert.ok(shutdownSequence.includes('mod_2'));
      assert.equal(registry.getStatus('mod_1'), 'STOPPED');
      assert.equal(registry.getStatus('mod_2'), 'STOPPED');
      assert.equal(registry.getStatus('mod_faulty_shutdown'), 'STOPPED');
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 5. Permission Registry Integration
  // ─────────────────────────────────────────────────────────────────────────────
  describe('5. Permission Registry Integration', () => {
    let registry: ModuleRegistry;
    let context: ModuleContext;

    beforeEach(() => {
      registry = new ModuleRegistry();
      context = createModuleContext(registry);
    });

    it('should register module permissions directly into the existing Platform Permission Registry', async () => {
      const samplePermissionKey = `test_mod_${Date.now()}.report.view`;

      registry.register({
        id: 'reports',
        name: 'Reports & Analytics',
        version: '1.0.0',
        permissions: [
          {
            key: samplePermissionKey,
            name: 'View Analytics Reports',
            description: 'Allows viewing analytics dashboards and reports',
            group: 'Reports',
            module: 'reports',
          },
        ],
      });

      assert.equal(PermissionRegistry.has(samplePermissionKey), false);

      await registry.initializeAll(context);

      assert.equal(PermissionRegistry.has(samplePermissionKey), true);
      const registered = PermissionRegistry.getRegistered();
      const found = registered.find((p) => p.key === samplePermissionKey);
      assert.ok(found);
      assert.equal(found?.name, 'View Analytics Reports');
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 6. Route Registration & Isolated Namespace Mounting
  // ─────────────────────────────────────────────────────────────────────────────
  describe('6. Route Registration & Namespace Isolation', () => {
    let registry: ModuleRegistry;
    let context: ModuleContext;

    beforeEach(() => {
      registry = new ModuleRegistry();
      context = createModuleContext(registry);
    });

    it('should allow modules to register isolated route namespaces', async () => {
      let routeRegistered = false;

      registry.register({
        id: 'custom_service',
        name: 'Custom Service',
        version: '1.0.0',
        registerRoutes: ({ router, prefix }) => {
          assert.equal(prefix, '/api/v1/custom_service');
          router.get('/status', (_req, res) => {
            res.json({ ok: true });
          });
          routeRegistered = true;
        },
      });

      await registry.initializeAll(context);
      assert.equal(routeRegistered, true);
      assert.ok(registry.getRouter());
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 7. Platform Module HTTP Inspection API
  // ─────────────────────────────────────────────────────────────────────────────
  describe('7. Platform Module HTTP API', () => {
    it('GET /api/v1/platform/modules should require authentication', async () => {
      const res = await fetch(`${baseUrl}/api/v1/platform/modules`);
      assert.equal(res.status, 401);
    });

    it('GET /api/v1/platform/modules should require organization context header', async () => {
      const res = await fetch(`${baseUrl}/api/v1/platform/modules`, {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });
      assert.equal(res.status, 400);
    });

    it('GET /api/v1/platform/modules should return list of modules with status', async () => {
      const res = await fetch(`${baseUrl}/api/v1/platform/modules`, {
        headers: {
          Authorization: `Bearer ${authToken}`,
          'X-Organization-ID': orgId,
        },
      });

      assert.equal(res.status, 200);
      const json = (await res.json()) as any;
      assert.equal(json.success, true);
      assert.ok(Array.isArray(json.data));
    });

    it('GET /api/v1/platform/modules/:id should return 404 for non-existent module', async () => {
      const res = await fetch(`${baseUrl}/api/v1/platform/modules/non_existent_module`, {
        headers: {
          Authorization: `Bearer ${authToken}`,
          'X-Organization-ID': orgId,
        },
      });

      assert.equal(res.status, 404);
      const json = (await res.json()) as any;
      assert.equal(json.success, false);
      assert.ok(json.error.message.includes('non_existent_module'));
    });
  });
});
