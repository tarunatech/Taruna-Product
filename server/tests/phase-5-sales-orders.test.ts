import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'http';
import { createApp } from '../src/app';
import { pool } from '../src/database/db';

describe('Phase 5 — Sales Orders Sub-Module Integration Tests', () => {
  let server: Server;
  let baseUrl: string;

  let token: string;
  let userId: string;
  let orgId: string;

  let testCustomerId: string;
  let testQuotationId: string;
  let createdSalesOrderId: string;
  let createdFromQuoteOrderId: string;

  before(async () => {
    // 1. Ensure required tables exist
    const client = await pool.connect();
    try {
      await client.query(`
        CREATE TABLE IF NOT EXISTS sales_orders (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
          order_number TEXT NOT NULL,
          customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
          quotation_id UUID REFERENCES quotations(id) ON DELETE SET NULL,
          status TEXT NOT NULL DEFAULT 'DRAFT',
          order_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          delivery_date TIMESTAMPTZ,
          subtotal DOUBLE PRECISION NOT NULL DEFAULT 0,
          tax_amount DOUBLE PRECISION NOT NULL DEFAULT 0,
          discount_amount DOUBLE PRECISION NOT NULL DEFAULT 0,
          total_amount DOUBLE PRECISION NOT NULL DEFAULT 0,
          currency VARCHAR(3) NOT NULL DEFAULT 'USD',
          shipping_address TEXT,
          billing_address TEXT,
          notes TEXT,
          terms TEXT,
          created_by_id UUID REFERENCES users(id) ON DELETE SET NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS sales_order_items (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
          sales_order_id UUID NOT NULL REFERENCES sales_orders(id) ON DELETE CASCADE,
          item_description TEXT NOT NULL,
          quantity DOUBLE PRECISION NOT NULL DEFAULT 1,
          unit_price DOUBLE PRECISION NOT NULL DEFAULT 0,
          tax_rate DOUBLE PRECISION NOT NULL DEFAULT 0,
          discount DOUBLE PRECISION NOT NULL DEFAULT 0,
          line_total DOUBLE PRECISION NOT NULL DEFAULT 0,
          order_index INTEGER NOT NULL DEFAULT 0,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
    } finally {
      client.release();
    }

    // 2. Start HTTP Server
    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        baseUrl = `http://localhost:${port}/api/v1`;
        resolve();
      });
    });

    // 3. Register & Login Test Admin
    const email = `order-tester-${Date.now()}@example.com`;
    const password = 'Password123!';
    const regRes = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        password,
        firstName: 'Order',
        lastName: 'Tester',
      }),
    });
    const regData = (await regRes.json()) as any;
    userId = regData.data.id;

    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const loginData = (await loginRes.json()) as any;
    token = loginData.data.accessToken;

    // Create Organization (which automatically assigns Owner role)
    const orgRes = await fetch(`${baseUrl}/organizations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ name: 'Order Test Organization', currency: 'USD' }),
    });
    const orgData = (await orgRes.json()) as any;
    orgId = orgData.data.id;

    // 4. Create a Test Customer
    const custRes = await fetch(`${baseUrl}/sales/customers`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'X-Organization-ID': orgId,
      },
      body: JSON.stringify({
        customerCode: `CUST-${Date.now()}`,
        name: 'Apex Industrial Corp',
        email: `contact-${Date.now()}@apexindustrial.com`,
        phone: '+1 555-0909',
        address: '88 Industrial Way',
        city: 'Detroit',
      }),
    });
    const custData = (await custRes.json()) as any;
    testCustomerId = custData.data.id;

    // 5. Create an Accepted Test Quotation
    const quoteRes = await fetch(`${baseUrl}/sales/quotations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'X-Organization-ID': orgId,
      },
      body: JSON.stringify({
        customerId: testCustomerId,
        currency: 'USD',
        notes: 'Quote for precision tooling',
        items: [
          {
            itemDescription: 'Carbide End Mill 10mm',
            quantity: 5,
            unitPrice: 40.0,
            taxRate: 10.0,
            discount: 10.0,
          },
        ],
      }),
    });
    const quoteData = (await quoteRes.json()) as any;
    testQuotationId = quoteData.data.id;

    // Accept the quotation so it can be converted
    await fetch(`${baseUrl}/sales/quotations/${testQuotationId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'X-Organization-ID': orgId,
      },
      body: JSON.stringify({ status: 'ACCEPTED' }),
    });
  });

  after(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  // ─── Direct Creation & Financial Math ───────────────────────────────────────
  it('should create a direct sales order with line items and verify math totals', async () => {
    const res = await fetch(`${baseUrl}/sales/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'X-Organization-ID': orgId,
      },
      body: JSON.stringify({
        customerId: testCustomerId,
        currency: 'USD',
        shippingAddress: 'Plant #3 Receiving Dock',
        billingAddress: 'Accounting Dept, HQ',
        notes: 'Priority air freight',
        items: [
          {
            itemDescription: 'High-Torque Stepper Motor',
            quantity: 10,
            unitPrice: 150.0,
            taxRate: 5.0,
            discount: 100.0, // Subtotal: 1500, Discount: 100, Base: 1400, Tax (5%): 70 -> Line total: 1470
          },
          {
            itemDescription: 'CNC Control Board v3',
            quantity: 2,
            unitPrice: 300.0,
            taxRate: 10.0,
            discount: 0.0, // Subtotal: 600, Discount: 0, Base: 600, Tax (10%): 60 -> Line total: 660
          },
        ],
      }),
    });

    assert.equal(res.status, 201);
    const body = (await res.json()) as any;
    assert.equal(body.success, true);
    assert.ok(body.data.id);
    assert.ok(body.data.orderNumber.startsWith('SO-'));
    assert.equal(body.data.status, 'DRAFT');
    assert.equal(body.data.items.length, 2);

    // Verify Financial Math:
    // Subtotal = 1500 + 600 = 2100
    // Discount = 100 + 0 = 100
    // Tax = 70 + 60 = 130
    // Total = 2100 - 100 + 130 = 2130
    assert.equal(body.data.subtotal, 2100);
    assert.equal(body.data.discountAmount, 100);
    assert.equal(body.data.taxAmount, 130);
    assert.equal(body.data.totalAmount, 2130);

    createdSalesOrderId = body.data.id;
  });

  // ─── Fetch Single Sales Order by ID ─────────────────────────────────────────
  it('should retrieve detailed sales order with customer and line items', async () => {
    const res = await fetch(`${baseUrl}/sales/orders/${createdSalesOrderId}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'X-Organization-ID': orgId,
      },
    });

    assert.equal(res.status, 200);
    const body = (await res.json()) as any;
    assert.equal(body.success, true);
    assert.equal(body.data.id, createdSalesOrderId);
    assert.equal(body.data.customer.name, 'Apex Industrial Corp');
    assert.equal(body.data.items.length, 2);
    assert.equal(body.data.items[0].itemDescription, 'High-Torque Stepper Motor');
  });

  // ─── List Sales Orders with Pagination & Filters ────────────────────────────
  it('should list sales orders with status and search filters', async () => {
    const res = await fetch(`${baseUrl}/sales/orders?status=DRAFT&search=Apex`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'X-Organization-ID': orgId,
      },
    });

    assert.equal(res.status, 200);
    const body = (await res.json()) as any;
    assert.equal(body.success, true);
    assert.ok(Array.isArray(body.data.items));
    assert.ok(body.data.items.length >= 1);
    assert.equal(body.data.items[0].id, createdSalesOrderId);
    assert.equal(body.data.items[0].itemCount, 2);
  });

  // ─── Convert Accepted Quotation to Sales Order ──────────────────────────────
  it('should convert an ACCEPTED quotation into a confirmed sales order in 1 click', async () => {
    const res = await fetch(`${baseUrl}/sales/orders/from-quotation`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'X-Organization-ID': orgId,
      },
      body: JSON.stringify({
        quotationId: testQuotationId,
        shippingAddress: 'Destination Factory B',
      }),
    });

    assert.equal(res.status, 201);
    const body = (await res.json()) as any;
    assert.equal(body.success, true);
    assert.ok(body.data.id);
    assert.equal(body.data.quotationId, testQuotationId);
    assert.equal(body.data.status, 'CONFIRMED'); // Converted quotes become CONFIRMED orders
    assert.equal(body.data.items.length, 1);
    assert.equal(body.data.items[0].itemDescription, 'Carbide End Mill 10mm');

    createdFromQuoteOrderId = body.data.id;
  });

  // ─── State Machine Transitions ──────────────────────────────────────────────
  it('should progress sales order through fulfillment state machine', async () => {
    // 1. DRAFT -> CONFIRMED
    let res = await fetch(`${baseUrl}/sales/orders/${createdSalesOrderId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'X-Organization-ID': orgId,
      },
      body: JSON.stringify({ status: 'CONFIRMED' }),
    });
    assert.equal(res.status, 200);
    let body = (await res.json()) as any;
    assert.equal(body.data.status, 'CONFIRMED');

    // 2. CONFIRMED -> PROCESSING
    res = await fetch(`${baseUrl}/sales/orders/${createdSalesOrderId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'X-Organization-ID': orgId,
      },
      body: JSON.stringify({ status: 'PROCESSING' }),
    });
    assert.equal(res.status, 200);
    body = (await res.json()) as any;
    assert.equal(body.data.status, 'PROCESSING');

    // 3. PROCESSING -> SHIPPED
    res = await fetch(`${baseUrl}/sales/orders/${createdSalesOrderId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'X-Organization-ID': orgId,
      },
      body: JSON.stringify({ status: 'SHIPPED' }),
    });
    assert.equal(res.status, 200);
    body = (await res.json()) as any;
    assert.equal(body.data.status, 'SHIPPED');

    // 4. SHIPPED -> DELIVERED
    res = await fetch(`${baseUrl}/sales/orders/${createdSalesOrderId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'X-Organization-ID': orgId,
      },
      body: JSON.stringify({ status: 'DELIVERED' }),
    });
    assert.equal(res.status, 200);
    body = (await res.json()) as any;
    assert.equal(body.data.status, 'DELIVERED');
  });

  // ─── Protection Guards ──────────────────────────────────────────────────────
  it('should block modification or deletion of delivered sales orders', async () => {
    // Attempt to delete delivered order
    const delRes = await fetch(`${baseUrl}/sales/orders/${createdSalesOrderId}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
        'X-Organization-ID': orgId,
      },
    });
    assert.equal(delRes.status, 400);

    // Attempt to edit delivered order
    const putRes = await fetch(`${baseUrl}/sales/orders/${createdSalesOrderId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'X-Organization-ID': orgId,
      },
      body: JSON.stringify({ notes: 'Trying to update delivered order' }),
    });
    assert.equal(putRes.status, 400);
  });
});
