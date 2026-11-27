# 📚 TarunaERP REST API Specification

> **Base URL:** `http://localhost:5000/api/v1`  
> **Health Check Base URL:** `http://localhost:5000/health`  
> **Format:** JSON  
> **Content-Type:** `application/json`

---

## 🔒 Authentication & Headers

Protected endpoints require the following HTTP headers:

| Header | Description | Required | Example |
|---|---|:---:|---|
| `Authorization` | JWT access token obtained via Login / Register | ✅ | `Bearer eyJhbGciOi...` |
| `X-Organization-ID` | Active tenant organization UUID | ✅ *(Tenant endpoints)* | `e2a45b81-c7d9-4f32-bb19-4a9b9a6df012` |
| `Content-Type` | MIME type for payload bodies | ✅ | `application/json` |

### Standard Response Format (2xx)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Operation completed successfully",
  "data": { ... }
}
```

### Standard Error Format (4xx / 5xx)
```json
{
  "success": false,
  "statusCode": 400,
  "errorCode": "VALIDATION_FAILED",
  "message": "Validation failed on request body",
  "errors": [
    {
      "field": "email",
      "message": "Invalid email address"
    }
  ]
}
```

---

## 📑 Table of Contents

1. [Health & System](#1-health--system)
2. [Authentication (`/api/v1/auth`)](#2-authentication-apiv1auth)
3. [Organizations (`/api/v1/organizations`)](#3-organizations-apiv1organizations)
4. [RBAC & Access Control (`/api/v1/roles`, `/members`, `/permissions`, `/me`)](#4-rbac--access-control)
5. [Sales Module (`/api/v1/sales`)](#5-sales-module-apiv1sales)
   - [Customers](#51-customers-apiv1salescustomers)
   - [Quotations](#52-quotations-apiv1salesquotations)
   - [Sales Orders](#53-sales-orders-apiv1salesorders)
   - [Invoices](#54-invoices-apiv1salesinvoices)
   - [Payments](#55-payments-apiv1salespayments)
6. [CRM Module (`/api/v1/crm`)](#6-crm-module-apiv1crm)
   - [Dashboard](#61-crm-dashboard-apiv1crmdashboard)
   - [Leads](#62-leads-apiv1crmleads)
   - [Opportunities](#63-opportunities-apiv1crmopportunities)
   - [Contacts](#64-contacts-apiv1crmcontacts)
   - [Activities](#65-activities-apiv1crmactivities)
   - [Follow-ups](#66-follow-ups-apiv1crmfollowups)
7. [Purchase & Procurement Module (`/api/v1/purchase`)](#7-purchase--procurement-module-apiv1purchase)
   - [Suppliers](#71-suppliers-apiv1purchasesuppliers)
   - [Purchase Requests](#72-purchase-requests-apiv1purchaserequests)
   - [Purchase Orders](#73-purchase-orders-apiv1purchaseorders)
   - [Receipts / GRN](#74-receipts--grn-apiv1purchasereceipts)
   - [Supplier Bills](#75-supplier-bills-apiv1purchasebills)
8. [Human Resources (HR) Module (`/api/v1/hr`)](#8-human-resources-hr-module-apiv1hr)
   - [Departments](#81-departments-apiv1hrdepartments)
   - [Employees](#82-employees-apiv1hremployees)
   - [Attendance](#83-attendance-apiv1hrattendance)
   - [Leave Management](#84-leave-management-apiv1hrleave)
   - [Expenses](#85-expenses-apiv1hrexpenses)
9. [Platform Core & Reusable Services (`/api/v1/platform`)](#9-platform-core--reusable-services-apiv1platform)

---

## 1. Health & System

#### `GET /health`
Server uptime and basic liveness status.

**Response (200 OK):**
```json
{
  "status": "UP",
  "uptime": 124.5,
  "timestamp": "2026-08-24T10:00:00.000Z"
}
```

#### `GET /health/ready`
Readiness check verifying database connection and migrations.

---

## 2. Authentication (`/api/v1/auth`)

#### `POST /api/v1/auth/register`
Create a new user account.

**Request Body:**
```json
{
  "email": "admin@taruna.com",
  "password": "Password123!",
  "firstName": "Ronak",
  "lastName": "Patel"
}
```

**Response (201 Created):**
```json
{
  "success": true,
  "statusCode": 201,
  "message": "User registered successfully",
  "data": {
    "user": {
      "id": "e2a45b81-c7d9-4f32-bb19-4a9b9a6df012",
      "email": "admin@taruna.com",
      "firstName": "Ronak",
      "lastName": "Patel"
    },
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

#### `POST /api/v1/auth/login`
Authenticate with email and password.

**Request Body:**
```json
{
  "email": "admin@taruna.com",
  "password": "Password123!"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Login successful",
  "data": {
    "user": {
      "id": "e2a45b81-c7d9-4f32-bb19-4a9b9a6df012",
      "email": "admin@taruna.com",
      "firstName": "Ronak",
      "lastName": "Patel"
    },
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

#### `GET /api/v1/auth/me` *(Protected)*
Get authenticated user identity.

**Headers:** `Authorization: Bearer <token>`

---

## 3. Organizations (`/api/v1/organizations`)

#### `POST /api/v1/organizations` *(Protected)*
Create a new multi-tenant organization.

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "name": "Taruna Technologies",
  "slug": "taruna-tech"
}
```

**Response (201 Created):**
```json
{
  "success": true,
  "statusCode": 201,
  "message": "Organization created successfully",
  "data": {
    "id": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
    "name": "Taruna Technologies",
    "slug": "taruna-tech",
    "status": "ACTIVE",
    "createdAt": "2026-08-24T10:00:00.000Z"
  }
}
```

#### `GET /api/v1/organizations` *(Protected)*
List organizations the authenticated user belongs to.

---

## 4. RBAC & Access Control

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/roles` | List organization roles |
| `POST` | `/api/v1/roles` | Create a custom role |
| `GET` | `/api/v1/members` | List members in the active organization |
| `POST` | `/api/v1/members/invite` | Invite a new user to organization |
| `GET` | `/api/v1/permissions` | List all platform permissions |
| `GET` | `/api/v1/me` | Current user tenant context, roles, and effective permissions |

---

## 5. Sales Module (`/api/v1/sales`)

> All Sales endpoints require `Authorization: Bearer <token>` and `X-Organization-ID: <org_id>`.

```
Sales Lifecycle:
Customer  ──>  Quotation  ──>  Sales Order  ──>  Invoice  ──>  Payment
```

---

### 5.1 Customers (`/api/v1/sales/customers`)

| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `GET` | `/api/v1/sales/customers` | List customers (`?page=1&limit=10&search=`) | `sales.customer.view` |
| `GET` | `/api/v1/sales/customers/:id` | Get customer details | `sales.customer.view` |
| `POST` | `/api/v1/sales/customers` | Create new customer | `sales.customer.create` |
| `PUT` | `/api/v1/sales/customers/:id` | Update customer | `sales.customer.edit` |
| `DELETE` | `/api/v1/sales/customers/:id` | Soft-delete / deactivate customer | `sales.customer.delete` |

**POST /api/v1/sales/customers — Request Body:**
```json
{
  "name": "Acme Industrial Supplies",
  "email": "purchasing@acme.com",
  "phone": "+919876543210",
  "address": "45 Industrial Zone",
  "city": "Ahmedabad",
  "state": "Gujarat",
  "country": "India",
  "postalCode": "380001",
  "taxNumber": "GSTIN24AAACA1234A1Z5"
}
```

---

### 5.2 Quotations (`/api/v1/sales/quotations`)

| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `GET` | `/api/v1/sales/quotations` | List quotations (`?status=&customerId=`) | `sales.order.view` |
| `GET` | `/api/v1/sales/quotations/:id` | Get quotation with items & customer | `sales.order.view` |
| `POST` | `/api/v1/sales/quotations` | Create quotation with line items | `sales.order.create` |
| `PUT` | `/api/v1/sales/quotations/:id` | Update quotation | `sales.order.create` |
| `PATCH` | `/api/v1/sales/quotations/:id/status` | Update status (`SENT`, `ACCEPTED`, `REJECTED`, `EXPIRED`) | `sales.order.create` |
| `DELETE` | `/api/v1/sales/quotations/:id` | Delete draft quotation | `sales.order.delete` |

**POST /api/v1/sales/quotations — Request Body:**
```json
{
  "customerId": "8a5291fb-4890-4c3e-8fae-c1ec6635c029",
  "validUntil": "2026-12-31T23:59:59Z",
  "currency": "USD",
  "notes": "Valid for 30 days from proposal date",
  "terms": "50% advance, balance on delivery",
  "items": [
    {
      "itemDescription": "Enterprise Software License",
      "quantity": 5,
      "unitPrice": 1200.00,
      "taxRate": 18,
      "discount": 100.00
    },
    {
      "itemDescription": "Implementation & Setup Support",
      "quantity": 1,
      "unitPrice": 800.00,
      "taxRate": 18,
      "discount": 0.00
    }
  ]
}
```

---

### 5.3 Sales Orders (`/api/v1/sales/orders`)

| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `GET` | `/api/v1/sales/orders` | List sales orders (`?status=&customerId=&quotationId=`) | `sales.order.view` |
| `GET` | `/api/v1/sales/orders/:id` | Get order with line items, customer & quote | `sales.order.view` |
| `POST` | `/api/v1/sales/orders/from-quotation` | **1-Click Convert** accepted quote into Sales Order | `sales.order.create` |
| `POST` | `/api/v1/sales/orders` | Create Sales Order directly | `sales.order.create` |
| `PUT` | `/api/v1/sales/orders/:id` | Update Sales Order header & items (DRAFT/CONFIRMED) | `sales.order.update` |
| `PATCH` | `/api/v1/sales/orders/:id/status` | Change status (`CONFIRMED`, `PROCESSING`, `SHIPPED`, `DELIVERED`, `CANCELLED`) | `sales.order.update` |
| `DELETE` | `/api/v1/sales/orders/:id` | Delete DRAFT or CANCELLED order | `sales.order.delete` |

**POST /api/v1/sales/orders/from-quotation — Request Body:**
```json
{
  "quotationId": "48b3b3a1-7789-49ee-8aa9-2169b1897e01",
  "deliveryDate": "2026-09-15T00:00:00Z",
  "shippingAddress": "45 Industrial Zone, Ahmedabad, Gujarat",
  "billingAddress": "45 Industrial Zone, Ahmedabad, Gujarat",
  "notes": "Expedited processing requested"
}
```

---

### 5.4 Invoices (`/api/v1/sales/invoices`)

| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `GET` | `/api/v1/sales/invoices` | List invoices (`?status=&customerId=&salesOrderId=&overdue=true`) | `sales.invoice.view` |
| `GET` | `/api/v1/sales/invoices/:id` | Get invoice by ID with balance details | `sales.invoice.view` |
| `POST` | `/api/v1/sales/invoices/from-sales-order` | **1-Click Convert** Sales Order into Invoice | `sales.invoice.create` |
| `POST` | `/api/v1/sales/invoices` | Create invoice directly | `sales.invoice.create` |
| `PUT` | `/api/v1/sales/invoices/:id` | Update draft invoice | `sales.invoice.update` |
| `PATCH` | `/api/v1/sales/invoices/:id/status` | Update status (`SENT`, `PAID`, `OVERDUE`, `CANCELLED`) | `sales.invoice.update` |
| `PATCH` | `/api/v1/sales/invoices/:id/payment` | Record payment directly against invoice | `sales.invoice.payment` |
| `DELETE` | `/api/v1/sales/invoices/:id` | Delete DRAFT or CANCELLED invoice | `sales.invoice.delete` |

**POST /api/v1/sales/invoices/from-sales-order — Request Body:**
```json
{
  "salesOrderId": "7c8230aa-3b21-4f9e-a89c-091a92e1045e",
  "dueDate": "2026-09-30T23:59:59Z",
  "notes": "Net 30 invoice terms"
}
```

---

### 5.5 Payments (`/api/v1/sales/payments`)

| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `GET` | `/api/v1/sales/payments` | List payments (`?invoiceId=&customerId=&paymentMethod=&status=`) | `sales.payment.view` |
| `GET` | `/api/v1/sales/payments/invoice/:invoiceId` | Get all payments for a specific invoice | `sales.payment.view` |
| `GET` | `/api/v1/sales/payments/:id` | Get payment by ID | `sales.payment.view` |
| `POST` | `/api/v1/sales/payments` | Record new payment (auto-updates invoice `amountPaid` & `status`) | `sales.payment.create` |
| `PATCH` | `/api/v1/sales/payments/:id/status` | Void or Refund payment (reverses invoice balance) | `sales.payment.refund` |
| `DELETE` | `/api/v1/sales/payments/:id` | Delete FAILED or VOIDED payment | `sales.payment.delete` |

**POST /api/v1/sales/payments — Request Body:**
```json
{
  "invoiceId": "d381014e-1289-4bc2-b91c-a11681283e91",
  "paymentMethod": "UPI",
  "amount": 2500.00,
  "currency": "USD",
  "paymentDate": "2026-08-24T12:00:00Z",
  "reference": "UPI/1234567890/HDFC",
  "notes": "Initial milestone payment received"
}
```
*Supported Payment Methods:* `CASH`, `BANK_TRANSFER`, `CHEQUE`, `ONLINE`, `UPI`

**PATCH /api/v1/sales/payments/:id/status — Request Body (Void / Refund):**
```json
{
  "status": "REFUNDED",
  "notes": "Client requested refund due to duplicate transaction"
}
```

---

## 6. CRM Module (`/api/v1/crm`)

> All CRM endpoints require `Authorization: Bearer <token>` and `X-Organization-ID: <org_id>`.

---

### 6.1 CRM Dashboard (`/api/v1/crm/dashboard`)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/crm/dashboard/metrics` | High-level CRM metrics (total leads, open opps, pipeline value, conversion rate) |
| `GET` | `/api/v1/crm/dashboard/pipeline` | Pipeline breakdown grouped by stage |
| `GET` | `/api/v1/crm/dashboard/activities` | Upcoming and overdue activities summary |

---

### 6.2 Leads (`/api/v1/crm/leads`)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/crm/leads` | List leads (`?status=&source=&assignedToId=&search=`) |
| `GET` | `/api/v1/crm/leads/:id` | Get lead by ID |
| `POST` | `/api/v1/crm/leads` | Create new lead |
| `PUT` | `/api/v1/crm/leads/:id` | Update lead details |
| `POST` | `/api/v1/crm/leads/:id/convert` | Convert lead into an Account / Contact / Opportunity |
| `DELETE` | `/api/v1/crm/leads/:id` | Delete lead |

**POST /api/v1/crm/leads — Request Body:**
```json
{
  "firstName": "Amit",
  "lastName": "Shah",
  "company": "Apex Dynamics",
  "email": "amit.shah@apexdynamics.in",
  "phone": "+919825012345",
  "status": "NEW",
  "source": "WEBSITE",
  "notes": "Interested in TarunaERP manufacturing bundle"
}
```

---

### 6.3 Opportunities (`/api/v1/crm/opportunities`)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/crm/opportunities` | List opportunities (`?stage=&customerId=&assignedToId=`) |
| `GET` | `/api/v1/crm/opportunities/:id` | Get opportunity details |
| `POST` | `/api/v1/crm/opportunities` | Create new deal / opportunity |
| `PUT` | `/api/v1/crm/opportunities/:id` | Update opportunity |
| `PATCH` | `/api/v1/crm/opportunities/:id/stage` | Update pipeline stage (`PROSPECTING`, `QUALIFICATION`, `PROPOSAL`, `NEGOTIATION`, `CLOSED_WON`, `CLOSED_LOST`) |
| `DELETE` | `/api/v1/crm/opportunities/:id` | Delete opportunity |

**POST /api/v1/crm/opportunities — Request Body:**
```json
{
  "title": "50-Seat ERP Deployment",
  "customerId": "8a5291fb-4890-4c3e-8fae-c1ec6635c029",
  "amount": 25000.00,
  "currency": "USD",
  "stage": "PROPOSAL",
  "probability": 70,
  "expectedCloseDate": "2026-10-31T00:00:00Z"
}
```

---

### 6.4 Contacts (`/api/v1/crm/contacts`)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/crm/contacts` | List contacts (`?customerId=&search=`) |
| `GET` | `/api/v1/crm/contacts/:id` | Get contact by ID |
| `POST` | `/api/v1/crm/contacts` | Create a contact linked to customer |
| `PUT` | `/api/v1/crm/contacts/:id` | Update contact |
| `DELETE` | `/api/v1/crm/contacts/:id` | Delete contact |

**POST /api/v1/crm/contacts — Request Body:**
```json
{
  "customerId": "8a5291fb-4890-4c3e-8fae-c1ec6635c029",
  "firstName": "Pooja",
  "lastName": "Mehta",
  "email": "pooja.mehta@acme.com",
  "phone": "+919879012345",
  "jobTitle": "Head of Procurement",
  "isPrimary": true
}
```

---

### 6.5 Activities (`/api/v1/crm/activities`)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/crm/activities` | List logged activities (`?leadId=&opportunityId=&type=`) |
| `GET` | `/api/v1/crm/activities/:id` | Get activity by ID |
| `POST` | `/api/v1/crm/activities` | Log a call, meeting, email, or note |
| `PUT` | `/api/v1/crm/activities/:id` | Update activity |
| `DELETE` | `/api/v1/crm/activities/:id` | Delete activity |

**POST /api/v1/crm/activities — Request Body:**
```json
{
  "leadId": "2b9a77ee-45cd-41e9-918b-11782a991823",
  "type": "CALL",
  "subject": "Introductory Discovery Call",
  "description": "Discussed ERP requirements, customer requested a demo next Tuesday.",
  "durationMinutes": 30,
  "activityDate": "2026-08-24T14:30:00Z"
}
```
*Supported Types:* `CALL`, `MEETING`, `EMAIL`, `NOTE`, `TASK`

---

### 6.6 Follow-ups (`/api/v1/crm/followups`)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/crm/followups` | List pending / completed follow-ups (`?status=&priority=&dueFrom=`) |
| `GET` | `/api/v1/crm/followups/:id` | Get follow-up by ID |
| `POST` | `/api/v1/crm/followups` | Schedule a follow-up task |
| `PUT` | `/api/v1/crm/followups/:id` | Update follow-up |
| `PATCH` | `/api/v1/crm/followups/:id/complete` | Mark follow-up as completed |
| `DELETE` | `/api/v1/crm/followups/:id` | Delete follow-up |

**POST /api/v1/crm/followups — Request Body:**
```json
{
  "opportunityId": "9f81a1bb-201a-49ce-b89a-00192a819033",
  "title": "Send revised commercial proposal",
  "dueDate": "2026-08-28T17:00:00Z",
  "priority": "HIGH",
  "status": "PENDING"
}
```


---

## 7. Purchase & Procurement Module (`/api/v1/purchase`)

### 7.1 Suppliers (`/api/v1/purchase/suppliers`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/purchase/suppliers` | List all suppliers (`?search=&status=&limit=&offset=`) |
| `GET` | `/api/v1/purchase/suppliers/:id` | Get supplier details |
| `POST` | `/api/v1/purchase/suppliers` | Create new vendor / supplier profile |
| `PUT` | `/api/v1/purchase/suppliers/:id` | Update supplier details |
| `DELETE` | `/api/v1/purchase/suppliers/:id` | Delete supplier profile |

### 7.2 Purchase Requests (`/api/v1/purchase/requests`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/purchase/requests` | List internal purchase requisitions |
| `GET` | `/api/v1/purchase/requests/:id` | Get requisition details |
| `POST` | `/api/v1/purchase/requests` | Create purchase request |
| `PATCH` | `/api/v1/purchase/requests/:id/submit` | Submit requisition for manager approval |
| `PATCH` | `/api/v1/purchase/requests/:id/approve` | Approve requisition |
| `PATCH` | `/api/v1/purchase/requests/:id/reject` | Reject requisition |

### 7.3 Purchase Orders (`/api/v1/purchase/orders`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/purchase/orders` | List purchase orders (`?supplierId=&status=`) |
| `GET` | `/api/v1/purchase/orders/:id` | Get PO with itemized lines and totals |
| `POST` | `/api/v1/purchase/orders` | Create draft purchase order |
| `POST` | `/api/v1/purchase/orders/from-request` | Convert approved requisition into PO |
| `PATCH` | `/api/v1/purchase/orders/:id/issue` | Issue PO to supplier |
| `PATCH` | `/api/v1/purchase/orders/:id/cancel` | Cancel purchase order |

### 7.4 Receipts / GRN (`/api/v1/purchase/receipts`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/purchase/receipts` | List goods received notes |
| `GET` | `/api/v1/purchase/receipts/:id` | Get receipt details |
| `POST` | `/api/v1/purchase/receipts` | Record goods receipt against a PO |

### 7.5 Supplier Bills (`/api/v1/purchase/bills`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/purchase/bills` | List supplier vendor invoices |
| `GET` | `/api/v1/purchase/bills/:id` | Get supplier bill details |
| `POST` | `/api/v1/purchase/bills` | Register supplier invoice for payment |

---

## 8. Human Resources (HR) Module (`/api/v1/hr`)

### 8.1 Departments (`/api/v1/hr/departments`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/hr/departments` | List organizational departments |
| `GET` | `/api/v1/hr/departments/:id` | Get department details |
| `POST` | `/api/v1/hr/departments` | Create department |
| `PUT` | `/api/v1/hr/departments/:id` | Update department |
| `DELETE` | `/api/v1/hr/departments/:id` | Remove department |

### 8.2 Employees (`/api/v1/hr/employees`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/hr/employees` | List employees (`?departmentId=&status=`) |
| `GET` | `/api/v1/hr/employees/:id` | Get employee profile |
| `POST` | `/api/v1/hr/employees` | Onboard new employee |
| `PUT` | `/api/v1/hr/employees/:id` | Update employee information |

### 8.3 Attendance (`/api/v1/hr/attendance`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/hr/attendance` | Get attendance logs (`?employeeId=&date=`) |
| `POST` | `/api/v1/hr/attendance/check-in` | Record employee check-in |
| `POST` | `/api/v1/hr/attendance/check-out` | Record employee check-out |

### 8.4 Leave Management (`/api/v1/hr/leave`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/hr/leave` | List leave requests |
| `POST` | `/api/v1/hr/leave` | Apply for employee leave |
| `PATCH` | `/api/v1/hr/leave/:id/approve` | Approve leave request |
| `PATCH` | `/api/v1/hr/leave/:id/reject` | Reject leave request |

### 8.5 Expenses (`/api/v1/hr/expenses`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/hr/expenses` | List expense claims |
| `POST` | `/api/v1/hr/expenses` | Submit expense claim with receipt |
| `PATCH` | `/api/v1/hr/expenses/:id/approve` | Approve expense claim |
| `PATCH` | `/api/v1/hr/expenses/:id/reimburse` | Mark expense as reimbursed |

---

## 9. Platform Core & Reusable Services (`/api/v1/platform`)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/platform/modules` | Inspect loaded platform modules and lifecycle states |
| `GET` | `/api/v1/platform/modules/:id` | Get details and registered permissions of a specific module |
| `GET` | `/api/v1/platform/settings` | Read tenant organization settings |
| `PUT` | `/api/v1/platform/settings` | Update tenant organization settings (JSONB merge) |
| `GET` | `/api/v1/platform/notifications` | List in-app notifications for authenticated user |
| `PATCH` | `/api/v1/platform/notifications/:id/read` | Mark notification as read |
| `POST` | `/api/v1/platform/notifications/mark-all-read` | Bulk mark all notifications as read |
| `GET` | `/api/v1/platform/activities` | Query unified activity timeline stream across entities |
| `GET` | `/api/v1/platform/audit-logs` | Query tenant compliance audit trails |
