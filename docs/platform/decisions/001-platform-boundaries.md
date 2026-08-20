# ADR 001: Platform vs Application Layer Boundaries

**Date:** 2026-08-20  
**Status:** Accepted  
**Deciders:** Platform Architecture Team

---

## Context
TarunaERP is building a multi-tenant, modular Business OS where multiple engineers develop business modules (CRM, Sales, Inventory, Accounting, HR) in parallel. Without strict architectural boundaries, platform plumbing (auth, tenancy, files, notifications, audit) risks becoming tightly coupled with business logic.

---

## Decision
We enforce a strict horizontal platform boundary:
1. **Platform Layer:** Owns all cross-cutting infrastructure (Identity, Tenant Context, RBAC, Event Bus, Audit Logger, File Abstraction, Notification Delivery, Settings Engine, Module & Navigation Registries).
2. **Business Module Layer:** Owns domain workflows, business rules, and UI features.
3. **Dependency Rule:** Business modules depend on Platform contracts; the Platform must never import or depend on business module implementations.

---

## Alternatives Considered
- **Monolithic Shared Core:** Allowing modules and platform services to mutually reference each other. Rejected due to circular dependencies and architectural degradation.

---

## Reason
Clean separation ensures platform infrastructure can be scaled, tested, and updated without breaking domain logic, while enabling pluggable third-party modules.

---

## Consequences
- **Positive:** Pristine modular architecture, clear ownership, independent team velocity.
- **Negative:** Requires rigorous adherence to contracts and interfaces across all teams.
