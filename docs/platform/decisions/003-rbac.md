# ADR 003: Fine-Grained Organization-Scoped Role-Based Access Control (RBAC)

**Date:** 2026-08-20  
**Status:** Accepted  
**Deciders:** Platform Architecture Team

---

## Context
The initial boilerplate had a hardcoded string role enum (`'ADMIN' | 'MANAGER' | 'USER'`). An enterprise Business OS requires custom organization-defined roles (e.g. "Senior Accountant", "Store Dispatcher") with fine-grained capability strings across dozens of business modules.

---

## Decision
We replace the hardcoded enum with a **Fine-Grained Dot-Notation RBAC Model**:
1. Modules declare capability keys in their manifests (e.g. `sales.order.create`, `inventory.stock.adjust`).
2. Roles are scoped to organizations (`roles` and `role_permissions` tables), allowing each tenant to create custom roles and assign precise permissions.
3. Express routes and UI components enforce permission checks via `requirePermission('module.entity.action')` and `<PermissionGuard>`.

---

## Alternatives Considered
- **Coarse Role Enums (Static Enum):** Cannot support custom roles needed by enterprise customers.
- **Pure Attribute-Based Access Control (ABAC):** Highly flexible but high runtime evaluation overhead and difficult for tenant admins to manage via UI.

---

## Reason
Dot-notation RBAC strikes the right balance between granular security, intuitive UI role management for business owners, and low-latency permission evaluation in middleware.

---

## Consequences
- **Positive:** Full flexibility for tenants to create custom roles; modules can register new permissions dynamically.
- **Negative:** User permission lists must be cached in memory/Redis to avoid repetitive DB lookups on high-frequency API requests.
