# TarunaERP — System Architecture & Module Documentation

**Document Version:** 2.0.0  
**Architecture Style:** Multi-Tenant Modular Monolith (Backend) + Feature-Sliced Modular Application (Frontend)  
**Scope:** Current System Structure, Functional Modules, Onboarding Flow, Multi-Tenancy, RBAC & Core Workflows

---

## Table of Contents

1. [System Overview & Architectural Pillars](#1-system-overview--architectural-pillars)
2. [Overall System Structure](#2-overall-system-structure)
3. [Public Site & Self-Service Onboarding Flow](#3-public-site--self-service-onboarding-flow)
4. [Platform Core & Administration Architecture](#4-platform-core--administration-architecture)
5. [Business Domain Modules](#5-business-domain-modules)
   - [5.1 CRM (Customer Relationship Management)](#51-crm-customer-relationship-management)
   - [5.2 Sales & Order Management](#52-sales--order-management)
   - [5.3 Purchase & Procurement](#53-purchase--procurement)
   - [5.4 Human Resources (HR)](#54-human-resources-hr)
6. [Key End-to-End Business Workflows](#6-key-end-to-end-business-workflows)
7. [Multi-Tenancy & RBAC Architecture](#7-multi-tenancy--rbac-architecture)
8. [Data Architecture Overview](#8-data-architecture-overview)

---

## 1. System Overview & Architectural Pillars

**TarunaERP** is a modular, multi-tenant Enterprise Resource Planning (ERP) platform designed around isolated business domains and shared platform capabilities.

### Core Architectural Principles
1. **Modular Monolith (Backend):** All business domains live inside a single deployable server with strict module boundaries (`auth`, `organization`, `rbac`, `CRM`, `sales`, `purchase`, `hr`). Modules do not reach across each other's internal layers arbitrarily; cross-cutting capabilities are provided by the Platform Core.
2. **Feature-Based Modularity (Frontend):** Each ERP domain is encapsulated under its own feature directory with dedicated API clients, state hooks, validation schemas, reusable modals/badges, pages, and route definitions, all plugged into a shared application shell (`MainLayout`, `Sidebar`, `Header`).
3. **Strict Organization Isolation (Multi-Tenancy):** Every business record belongs to an `organization_id`. API requests carry the active organization context (`X-Organization-ID`), and every repository query filters by `organization_id`.
4. **Role-Based Access Control (RBAC):** Every route, page, and action is governed by granular permission keys (`<module>.<resource>.<action>`).
5. **Self-Service ERP Configuration:** Prospective customers can explore TarunaERP on the public site, select the exact ERP applications they need, provide business details, and enter a personalized ERP workspace displaying only their chosen modules.

---

## 2. Overall System Structure

```
TarunaERP/
├── client/src/
│   ├── app/                  # Application shell: central API client, providers, store, AppRouter
│   ├── components/           # Shared layout (MainLayout, Sidebar, Header), UI primitives, DataTable, StatsCard, RequirePermission
│   ├── constants/            # Centralized route constants (ROUTES)
│   ├── public-site/          # Marketing website (Landing, Platform, Solutions, Industries, Pricing, Resources, Contact)
│   └── features/
│       ├── auth/             # Login, Register, Auth hooks, Permission hooks, post-signup module selection
│       ├── onboarding/       # Odoo-inspired self-service flow (Choose Apps -> Business Info -> Ready -> /workspace)
│       ├── platform/         # Organizations, Roles, Members, Settings, Notifications, Audit Logs, Activities, Module Registry
│       ├── crm/              # CRM Dashboard, Leads, Lead Detail, Opportunities, Contacts, Activities, Follow-ups
│       ├── sales/            # Sales Dashboard, Customers, Quotations, Sales Orders, Invoices, Payments
│       ├── purchase/         # Purchase Dashboard, Suppliers, Purchase Requests, Purchase Orders, Goods Receipts, Supplier Bills
│       └── hr/               # HR Dashboard, Employees, Employee Detail, Departments, Attendance, Leave, Expenses
│
└── server/src/
    ├── common/               # Cross-cutting middleware (Auth, Organization Context, RBAC, Validation, Logging, Errors)
    ├── database/             # Schema definitions (per module), DB connection pool, migrations, and seed script
    ├── platform/             # Module Registry, In-Memory Event Bus, Permission Registry, Core Platform Services
    ├── routes/               # Root API v1 router (/api/v1/*)
    └── modules/
        ├── auth/             # User registration, login, token refresh, profile
        ├── organization/     # Organization creation, membership lookup, system role provisioning
        ├── rbac/             # Roles, permissions catalog, member role assignment, /me/permissions
        ├── CRM/              # CRM domain modules
        ├── sales/            # Sales domain modules
        ├── purchase/         # Purchase domain modules
        └── hr/               # HR domain modules
```

### Request & UI Flow
```
Public Site / Onboarding (/onboarding/*) ──► Personalized Workspace (/workspace)
                                                    │
Authenticated Shell (MainLayout) ◄──────────────────┘ (via Login / Sign In)
 ├── Top Header (Breadcrumbs, Search, Notifications, Profile)
 ├── Dynamic Sidebar (CRM, Sales, Purchase, HR, Platform — gated by RBAC permissions)
 └── API Client (Bearer JWT + X-Organization-ID)
         │
         ▼
Backend API (/api/v1/*)
 ├── requireAuth ──► requireOrganization ──► requirePermission
 └── Controller ──► Service ──► Repository ──► PostgreSQL (Tenant-Isolated)
```

---

## 3. Public Site & Self-Service Onboarding Flow

TarunaERP separates the public acquisition experience from the authenticated multi-tenant ERP shell while connecting them through a guided onboarding journey:

1. **Public Marketing Website (`/`)**
   - Includes `PublicNavbar`, `HeroSection`, `ModuleOverview`, `PlatformArchitecture`, `IndustrySolutions`, `PricingSection`, `FinalCTA`, and dedicated pages (`/platform`, `/solutions`, `/industries`, `/pricing`, `/resources`, `/contact`).
   - Primary **"Get Started"** / **"Start Free"** CTAs route prospective customers into the onboarding flow.
2. **Step 1 — Choose Your ERP Applications (`/onboarding/apps`)**
   - Displays a categorized catalog of TarunaERP's actual implemented modules:
     - **Sales & CRM:** CRM, Sales
     - **Purchase & Supply Chain:** Purchase
     - **Human Resources:** Human Resources
     - **Platform & Administration:** Organization Management, User Management, Roles & Permissions, Settings & Audit
   - Supports multi-select cards, **Select All**, **Clear Selection**, and a fixed bottom summary bar (`X Applications Selected` → **Continue**).
3. **Step 2 — Business Information (`/onboarding/get-started`)**
   - Shows the selected applications summary with a **Change Apps Selection** option.
   - Collects business details (First Name, Last Name, Company Name, Business Email, Phone Number, Country, Language, Company Size, Primary Business Interest) with client-side validation.
4. **Step 3 — Workspace Initialization (`/onboarding/ready`)**
   - Simulates workspace preparation and confirms the configured application stack before entering the workspace.
5. **Step 4 — Personalized Customer Workspace (`/workspace`)**
   - Renders a workspace shell with a company switcher, profile menu, and a dynamic left sidebar showing **only the modules selected during onboarding**, plus quick links to launch live ERP modules once signed in.
6. **Direct Authentication (`/login`, `/register`, `/onboarding/modules`)**
   - Existing users sign in directly at `/login` into `/dashboard` and full ERP routes.
   - Direct sign-up at `/register` also supports selecting high-level requirements (`Website`, `E-Commerce`, `ERP Suite` modules) at `/onboarding/modules`.

---

## 4. Platform Core & Administration Architecture

The Platform layer provides foundational multi-tenant and governance capabilities shared by every business module:

| Subsystem | Frontend Route(s) | Backend Base Route | Capabilities |
|---|---|---|---|
| **Authentication** | `/login`, `/register` | `/api/v1/auth` | Registration, login, session refresh, logout, password change, current user (`/me`) |
| **Organizations** | `/app/platform/organizations` | `/api/v1/organizations` | Create organizations, list user organizations, switch active workspace (`X-Organization-ID`) |
| **Roles & Permissions** | `/app/platform/roles` | `/api/v1/roles`, `/api/v1/permissions`, `/api/v1/me` | View system/custom roles, create/edit/delete custom roles, manage permission matrix |
| **Members** | `/app/platform/members` | `/api/v1/members` | View organization members, assign/remove roles per member |
| **Settings** | `/app/platform/settings`, `/settings` | `/api/v1/platform/settings` | Tenant-scoped configuration |
| **Notifications** | `/app/platform/notifications` | `/api/v1/platform/notifications` | User notifications, unread bell indicator, mark-as-read |
| **Audit Logs** | `/app/platform/audit-logs` | `/api/v1/platform/audit-logs` | Immutable entity change history |
| **Activity Timeline** | `/app/platform/activities` | `/api/v1/platform/activities` | Cross-module chronological activity stream |
| **Module Registry** | `/app/platform/modules` | `/api/v1/platform/modules` | Inspect registered platform modules and lifecycle states |

---

## 5. Business Domain Modules

### 5.1 CRM (Customer Relationship Management)
- **Frontend:** `/crm`, `/crm/leads`, `/crm/leads/:id`, `/crm/opportunities`, `/crm/contacts`, `/crm/activities`, `/crm/followups`
- **Backend:** `/api/v1/crm/*`
- **Submodules:**
  - **Dashboard:** Pipeline summary and CRM metrics.
  - **Leads:** Lead capture, scoring/status (`NEW`, `CONTACTED`, `QUALIFIED`, `CONVERTED`, `DISQUALIFIED`), detail profile, and **Lead Conversion** workflow.
  - **Opportunities:** Sales pipeline stages (`PROSPECTING`, `QUALIFICATION`, `PROPOSAL`, `NEGOTIATION`, `CLOSED_WON`, `CLOSED_LOST`), deal value, probability, and close dates.
  - **Contacts:** Contact directory linked to accounts/leads.
  - **Activities & Follow-ups:** Calls, meetings, tasks, and scheduled follow-ups.

### 5.2 Sales & Order Management
- **Frontend:** `/sales`, `/sales/customers`, `/sales/quotations`, `/sales/orders`, `/sales/invoices`, `/sales/payments`
- **Backend:** `/api/v1/sales/*`
- **Submodules:**
  - **Dashboard:** Revenue, order, invoice, and payment overview.
  - **Customers:** Customer directory, tax numbers, addresses, and statuses (`ACTIVE`, `INACTIVE`, `BLOCKED`).
  - **Quotations:** Itemized quotes with tax/discount calculation and status flow (`DRAFT`, `SENT`, `ACCEPTED`, `REJECTED`, `EXPIRED`).
  - **Sales Orders:** Itemized orders with fulfillment statuses (`DRAFT`, `CONFIRMED`, `PROCESSING`, `SHIPPED`, `DELIVERED`, `CANCELLED`).
  - **Invoices:** Customer billing (`DRAFT`, `SENT`, `PAID`, `OVERDUE`, `CANCELLED`).
  - **Payments:** Payment recording (`CASH`, `BANK_TRANSFER`, `CHEQUE`, `ONLINE`, `UPI`) and statuses (`COMPLETED`, `FAILED`, `REFUNDED`, `VOIDED`).

### 5.3 Purchase & Procurement
- **Frontend:** `/purchase`, `/purchase/suppliers`, `/purchase/requests`, `/purchase/orders`, `/purchase/receipts`, `/purchase/bills`
- **Backend:** `/api/v1/purchase/*`
- **Submodules:**
  - **Dashboard:** Procurement overview across suppliers, requests, orders, receipts, and bills.
  - **Suppliers:** Vendor directory, tax numbers, bank details, and status (`ACTIVE`, `INACTIVE`, `BLOCKED`).
  - **Purchase Requests:** Internal requisitions with line items and approval workflow (`DRAFT`, `SUBMITTED`, `APPROVED`, `REJECTED`, `CONVERTED`, `CANCELLED`).
  - **Purchase Orders:** Supplier orders (with optional PR prefill) and status flow (`DRAFT`, `SENT`, `ACKNOWLEDGED`, `PARTIALLY_RECEIVED`, `RECEIVED`, `CANCELLED`).
  - **Goods Receipts (GRN):** Receiving logs against POs with ordered vs. received quantities (`DRAFT`, `CONFIRMED`, `CANCELLED`).
  - **Supplier Bills:** Vendor bills with line items, status flow (`DRAFT`, `RECEIVED`, `PAID`, `OVERDUE`, `CANCELLED`), and partial/full payment recording.

### 5.4 Human Resources (HR)
- **Frontend:** `/hr`, `/hr/employees`, `/hr/employees/:id`, `/hr/departments`, `/hr/attendance`, `/hr/leave`, `/hr/expenses`
- **Backend:** `/api/v1/hr/*`
- **Submodules:**
  - **Dashboard:** Workforce KPIs (employees, departments, attendance logs, pending leave requests, submitted expenses).
  - **Employees:** Directory, creation/editing, employment types (`FULL_TIME`, `PART_TIME`, `CONTRACT`, `INTERN`), status transitions (`ACTIVE`, `INACTIVE`, `ON_LEAVE`, `TERMINATED`), and tabbed **Employee Detail** profile (attendance, leave, and expense history).
  - **Departments:** Organizational units, parent department hierarchy, manager assignment, and headcount.
  - **Attendance:** Check-in/check-out records and daily statuses (`PRESENT`, `ABSENT`, `HALF_DAY`, `LATE`).
  - **Leave Management:** Leave applications (`CASUAL`, `SICK`, `ANNUAL`, `UNPAID`, `MATERNITY`, `PATERNITY`) and approval workflow (`PENDING`, `APPROVED`, `REJECTED`, `CANCELLED`).
  - **HR Expenses:** Employee expense claims and approval/reimbursement workflow (`SUBMITTED`, `APPROVED`, `REJECTED`, `PAID`).

---

## 6. Key End-to-End Business Workflows

```mermaid
flowchart LR
    subgraph CRM["CRM Pipeline"]
        L[Lead] -->|Convert| O[Opportunity]
    end
    subgraph Sales["Quote-to-Cash"]
        Q[Quotation] -->|Convert| SO[Sales Order]
        SO --> INV[Invoice]
        INV --> PAY[Payment]
    end
    subgraph Purchase["Procure-to-Pay"]
        PR[Purchase Request] -->|Approve & Prefill| PO[Purchase Order]
        PO --> GRN[Goods Receipt]
        PO --> BILL[Supplier Bill]
        BILL --> BPAY[Bill Payment]
    end
    subgraph HR["Workforce Operations"]
        DEPT[Department] --> EMP[Employee]
        EMP --> ATT[Attendance]
        EMP --> LV[Leave Approval]
        EMP --> EXP[Expense Approval]
    end
```

---

## 7. Multi-Tenancy & RBAC Architecture

### Organization-Scoped Tenancy
- A user can belong to one or more organizations via `organization_memberships`.
- On login, the client selects an active organization and sends `X-Organization-ID` on every API request.
- All frontend query keys include the active `organizationId` so switching organizations immediately isolates cached data.

### Role & Permission Model
- **Per-Organization System Roles** (automatically provisioned when an organization is created):
  - **`Owner`** (`owner`): Full access across all registered permissions; protected so the last active Owner cannot be removed.
  - **`Admin`** (`admin`): Broad operational access (all permissions except `*.delete`).
  - **`Member`** (`member`): Read-only baseline (`*.view` permissions).
- **Custom Roles:** Owners/Admins can create custom roles and assign any subset of permissions via **Platform → Roles**.
- **Enforcement:**
  - **Frontend:** `RequirePermission` and `usePermissions` hide or guard unauthorized navigation items, pages, and action buttons.
  - **Backend:** `requirePermission('<key>')` middleware enforces authorization authoritatively on every endpoint.

---

## 8. Data Architecture Overview

Every domain table uses a `UUID` primary key and includes `organization_id` (referencing `organizations.id` with cascade delete) to guarantee strict tenant separation:

- **Identity & Tenancy:** `users`, `sessions`, `organizations`, `organization_memberships`
- **RBAC:** `roles`, `permissions`, `role_permissions`, `organization_membership_roles`
- **Platform:** `platform_settings`, `platform_sequences`, `platform_audit_logs`, `platform_notifications`, `platform_activities`, `platform_attachments`, `modules`, `organization_modules`
- **CRM:** `leads`, `opportunities`, `contacts`, `activities`, `followups`
- **Sales:** `customers`, `quotations`, `quotation_items`, `sales_orders`, `sales_order_items`, `invoices`, `invoice_items`, `payments`
- **Purchase:** `suppliers`, `purchase_requests`, `purchase_request_items`, `purchase_orders`, `purchase_order_items`, `receipts`, `receipt_items`, `supplier_bills`, `supplier_bill_items`
- **HR:** `departments`, `employees`, `attendance`, `leave_requests`, `hr_expenses`
