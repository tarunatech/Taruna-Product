import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'http';
import { createApp } from '../src/app';
import { initPlatformTables } from '../src/database/initPlatformTables';
import { migratePhase6Inventory } from '../src/database/migrate-phase-6-inventory';

describe('Phase 6 — Inventory Module Integration Tests', () => {
  let server: Server;
  let baseUrl: string;

  let token: string;
  let userId: string;
  let orgId: string;

  let categoryId: string;
  let warehouse1Id: string;
  let warehouse2Id: string;
  let productId: string;
  let transferId: string;
  let adjustmentId: string;

  const authHeaders = (custom: Record<string, string> = {}) => ({
    Authorization: `Bearer ${token}`,
    'X-Organization-ID': orgId,
    'Content-Type': 'application/json',
    ...custom,
  });

  before(async () => {
    // Ensure tables exist
    await initPlatformTables();
    await migratePhase6Inventory();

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

    // 1. Create User
    const userEmail = `inventory_admin_${Date.now()}@test.com`;
    const regRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: userEmail,
        password: 'Password123!',
        firstName: 'Inventory',
        lastName: 'Manager',
      }),
    });
    const regData = (await regRes.json()) as any;
    userId = regData.data.id;

    // 2. Login
    const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: userEmail, password: 'Password123!' }),
    });
    const loginData = (await loginRes.json()) as any;
    token = loginData.data.accessToken;

    // 3. Create Tenant Org (Assigns Owner role with all permissions)
    const orgRes = await fetch(`${baseUrl}/api/v1/organizations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ name: 'Logistics Depot Ltd' }),
    });
    const orgData = (await orgRes.json()) as any;
    orgId = orgData.data.id;
  });

  after(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 1. Categories
  // ─────────────────────────────────────────────────────────────────────────────
  describe('1. Category Management', () => {
    it('should create a root category', async () => {
      const res = await fetch(`${baseUrl}/api/v1/inventory/categories`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          name: 'Electronics',
          code: 'ELEC',
          description: 'Electronic devices & components',
        }),
      });

      const body = (await res.json()) as any;
      assert.equal(res.status, 201);
      assert.equal(body.data.name, 'Electronics');
      assert.equal(body.data.code, 'ELEC');
      categoryId = body.data.id;
    });

    it('should create a child sub-category', async () => {
      const res = await fetch(`${baseUrl}/api/v1/inventory/categories`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          name: 'Laptops',
          code: 'LAP',
          description: 'High performance notebooks',
          parentId: categoryId,
        }),
      });

      const body = (await res.json()) as any;
      assert.equal(res.status, 201);
      assert.equal(body.data.parentId, categoryId);
    });

    it('should fetch category tree with children', async () => {
      const res = await fetch(`${baseUrl}/api/v1/inventory/categories/tree`, {
        headers: authHeaders(),
      });

      const body = (await res.json()) as any;
      assert.equal(res.status, 200);
      assert(Array.isArray(body.data));
      const rootCat = body.data.find((c: any) => c.id === categoryId);
      assert(rootCat);
      assert.equal(rootCat.children.length, 1);
      assert.equal(rootCat.children[0].code, 'LAP');
    });

    it('should prevent duplicate category code in same organization', async () => {
      const res = await fetch(`${baseUrl}/api/v1/inventory/categories`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          name: 'Electronics Duplicate',
          code: 'ELEC',
        }),
      });

      assert.equal(res.status, 409);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 2. Warehouses
  // ─────────────────────────────────────────────────────────────────────────────
  describe('2. Warehouse Management', () => {
    it('should create a primary warehouse (auto-defaulted for first warehouse)', async () => {
      const res = await fetch(`${baseUrl}/api/v1/inventory/warehouses`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          name: 'Main Distribution Hub',
          code: 'WH-MAIN',
          city: 'New York',
          country: 'USA',
        }),
      });

      const body = (await res.json()) as any;
      assert.equal(res.status, 201);
      assert.equal(body.data.name, 'Main Distribution Hub');
      assert.equal(body.data.code, 'WH-MAIN');
      assert.equal(body.data.isDefault, true);
      warehouse1Id = body.data.id;
    });

    it('should create a secondary warehouse', async () => {
      const res = await fetch(`${baseUrl}/api/v1/inventory/warehouses`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          name: 'West Coast Annex',
          code: 'WH-WEST',
          city: 'Los Angeles',
          country: 'USA',
        }),
      });

      const body = (await res.json()) as any;
      assert.equal(res.status, 201);
      assert.equal(body.data.isDefault, false);
      warehouse2Id = body.data.id;
    });

    it('should set the secondary warehouse as default and unset the previous default', async () => {
      const patchRes = await fetch(`${baseUrl}/api/v1/inventory/warehouses/${warehouse2Id}/default`, {
        method: 'PATCH',
        headers: authHeaders(),
      });

      const patchBody = (await patchRes.json()) as any;
      assert.equal(patchRes.status, 200);
      assert.equal(patchBody.data.isDefault, true);

      // Verify original warehouse is no longer default
      const getRes = await fetch(`${baseUrl}/api/v1/inventory/warehouses/${warehouse1Id}`, {
        headers: authHeaders(),
      });
      const getBody = (await getRes.json()) as any;
      assert.equal(getBody.data.isDefault, false);

      // Switch default back to warehouse 1 for subsequent tests
      await fetch(`${baseUrl}/api/v1/inventory/warehouses/${warehouse1Id}/default`, {
        method: 'PATCH',
        headers: authHeaders(),
      });
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 3. Products
  // ─────────────────────────────────────────────────────────────────────────────
  describe('3. Products & Stock Initialization', () => {
    it('should create a product with initial stock', async () => {
      const res = await fetch(`${baseUrl}/api/v1/inventory/products`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          name: 'Pro Laptop 15"',
          sku: 'LAP-PRO-15',
          description: 'High end developer laptop',
          categoryId,
          unitOfMeasure: 'PCS',
          costPrice: 800,
          sellingPrice: 1200,
          currency: 'USD',
          taxRate: 10,
          reorderLevel: 5,
          initialStock: {
            warehouseId: warehouse1Id,
            quantity: 50,
          },
        }),
      });

      const body = (await res.json()) as any;
      assert.equal(res.status, 201);
      assert.equal(body.data.name, 'Pro Laptop 15"');
      assert.equal(body.data.sku, 'LAP-PRO-15');
      assert.equal(body.data.stockSummary.totalOnHand, 50);
      assert.equal(body.data.stockSummary.totalAvailable, 50);
      productId = body.data.id;
    });

    it('should fetch product details by ID with category and stock summary', async () => {
      const res = await fetch(`${baseUrl}/api/v1/inventory/products/${productId}`, {
        headers: authHeaders(),
      });

      const body = (await res.json()) as any;
      assert.equal(res.status, 200);
      assert.equal(body.data.id, productId);
      assert.equal(body.data.category.code, 'ELEC');
      assert.equal(body.data.stockSummary.totalOnHand, 50);
    });

    it('should list products with search filter', async () => {
      const res = await fetch(`${baseUrl}/api/v1/inventory/products?search=LAP`, {
        headers: authHeaders(),
      });

      const body = (await res.json()) as any;
      assert.equal(res.status, 200);
      assert.equal(body.data.items.length, 1);
      assert.equal(body.data.items[0].sku, 'LAP-PRO-15');
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 4. Stock Levels & Alerts
  // ─────────────────────────────────────────────────────────────────────────────
  describe('4. Stock Ledger & Low Stock Alerts', () => {
    it('should fetch stock ledger by product ID', async () => {
      const res = await fetch(`${baseUrl}/api/v1/inventory/stock/product/${productId}`, {
        headers: authHeaders(),
      });

      const body = (await res.json()) as any;
      assert.equal(res.status, 200);
      assert.equal(body.data.length, 1);
      assert.equal(body.data[0].warehouseId, warehouse1Id);
      assert.equal(body.data[0].quantityOnHand, 50);
      assert.equal(body.data[0].isLowStock, false);
    });

    it('should fetch stock ledger by warehouse ID', async () => {
      const res = await fetch(`${baseUrl}/api/v1/inventory/stock/warehouse/${warehouse1Id}`, {
        headers: authHeaders(),
      });

      const body = (await res.json()) as any;
      assert.equal(res.status, 200);
      assert.equal(body.data.length, 1);
      assert.equal(body.data[0].productId, productId);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 5. Stock Transfers
  // ─────────────────────────────────────────────────────────────────────────────
  describe('5. Inter-Warehouse Transfers', () => {
    it('should draft a stock transfer between warehouses', async () => {
      const res = await fetch(`${baseUrl}/api/v1/inventory/transfers`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          sourceWarehouseId: warehouse1Id,
          destinationWarehouseId: warehouse2Id,
          notes: 'Replenishing West Coast Annex stock',
          items: [
            {
              productId,
              quantity: 15,
            },
          ],
        }),
      });

      const body = (await res.json()) as any;
      assert.equal(res.status, 201);
      assert.equal(body.data.status, 'DRAFT');
      assert(body.data.transferNumber.startsWith('TR-'));
      assert.equal(body.data.items.length, 1);
      assert.equal(body.data.items[0].quantity, 15);
      transferId = body.data.id;
    });

    it('should mark transfer as in transit', async () => {
      const res = await fetch(`${baseUrl}/api/v1/inventory/transfers/${transferId}/send`, {
        method: 'PATCH',
        headers: authHeaders(),
      });

      const body = (await res.json()) as any;
      assert.equal(res.status, 200);
      assert.equal(body.data.status, 'IN_TRANSIT');
    });

    it('should complete transfer and perform transactional stock movement', async () => {
      const res = await fetch(`${baseUrl}/api/v1/inventory/transfers/${transferId}/complete`, {
        method: 'PATCH',
        headers: authHeaders(),
      });

      const body = (await res.json()) as any;
      assert.equal(res.status, 200);
      assert.equal(body.data.status, 'COMPLETED');

      // Verify stock in Source Warehouse (50 - 15 = 35)
      const stock1Res = await fetch(`${baseUrl}/api/v1/inventory/stock/warehouse/${warehouse1Id}`, {
        headers: authHeaders(),
      });
      const stock1Body = (await stock1Res.json()) as any;
      assert.equal(stock1Body.data[0].quantityOnHand, 35);

      // Verify stock in Destination Warehouse (0 + 15 = 15)
      const stock2Res = await fetch(`${baseUrl}/api/v1/inventory/stock/warehouse/${warehouse2Id}`, {
        headers: authHeaders(),
      });
      const stock2Body = (await stock2Res.json()) as any;
      assert.equal(stock2Body.data[0].quantityOnHand, 15);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 6. Stock Adjustments
  // ─────────────────────────────────────────────────────────────────────────────
  describe('6. Physical Stock Adjustments', () => {
    it('should create a stock adjustment draft with before/after calculations', async () => {
      const res = await fetch(`${baseUrl}/api/v1/inventory/adjustments`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          warehouseId: warehouse1Id,
          reason: 'DAMAGED',
          notes: '5 units water damaged during warehouse inspection',
          items: [
            {
              productId,
              quantityAdjusted: -5,
            },
          ],
        }),
      });

      const body = (await res.json()) as any;
      assert.equal(res.status, 201);
      assert.equal(body.data.status, 'DRAFT');
      assert(body.data.adjustmentNumber.startsWith('ADJ-'));
      assert.equal(body.data.items[0].quantityBefore, 35);
      assert.equal(body.data.items[0].quantityAdjusted, -5);
      assert.equal(body.data.items[0].quantityAfter, 30);
      adjustmentId = body.data.id;
    });

    it('should apply the adjustment and update the live stock ledger', async () => {
      const res = await fetch(`${baseUrl}/api/v1/inventory/adjustments/${adjustmentId}/apply`, {
        method: 'PATCH',
        headers: authHeaders(),
      });

      const body = (await res.json()) as any;
      assert.equal(res.status, 200);
      assert.equal(body.data.status, 'APPLIED');

      // Verify updated stock in Warehouse 1 (35 - 5 = 30)
      const stockRes = await fetch(`${baseUrl}/api/v1/inventory/stock/warehouse/${warehouse1Id}`, {
        headers: authHeaders(),
      });
      const stockBody = (await stockRes.json()) as any;
      assert.equal(stockBody.data[0].quantityOnHand, 30);
    });
  });
});
