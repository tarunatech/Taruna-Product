# ADR 005: Platform vs Business Module Separation of Concerns

**Date:** 2026-08-20  
**Status:** Accepted  
**Deciders:** Platform Architecture Team

---

## Context
A major risk in multi-developer ERP projects is blurring the line between generic platform infrastructure and specific business logic, resulting in monolithic spaghetti code.

---

## Decision
We enforce a strict **Unidirectional Boundary Hierarchy**:
1. **Platform Layer:** Owns horizontal capabilities (Auth, Organizations, RBAC, Settings, Events, Audit, Files, Notifications, Navigation, Plugins).
2. **Business Modules:** Own vertical business capabilities (CRM, Sales, Inventory, Purchase, Accounting, HR, etc.).
3. **Dependency Rule:** Business modules may depend on the Platform layer, but the Platform layer MUST NEVER depend on business module implementations or entities.

---

## Alternatives Considered
- **Flat Monolith (No Layer Distinction):** Treating all modules identically. Results in horizontal services importing business logic and causing architectural rot.

---

## Reason
Clear separation protects the core enterprise engine, ensures platform upgrades do not break business logic, and enables third-party plugin ecosystems.

---

## Consequences
- **Positive:** Pristine core architecture, independent module development, zero circular dependencies.
- **Negative:** Requires architecture governance and automated lint/import boundaries in CI to prevent accidental upward dependencies.
