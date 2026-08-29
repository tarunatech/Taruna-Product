# ADR 002: Multi-Tenancy via Shared Database & Row-Level Tenant Isolation

**Date:** 2026-08-20  
**Status:** Accepted  
**Deciders:** Platform Architecture Team

---

## Context
TarunaERP must support hundreds of organizations (tenants) efficiently while guaranteeing absolute data privacy and isolation between competing enterprises.

---

## Decision
We adopt a **Shared Database with Column-Based Tenant Isolation (Discriminator Column)** model in PostgreSQL.
1. Every business table MUST include `organization_id` as a foreign key to the `organizations` table.
2. Composite indexes `(organization_id, id)` and `(organization_id, created_at)` will be placed on all multi-tenant tables.
3. The Platform middleware automatically resolves and validates the tenant context from the user's session and binds it to `req.context.organizationId`.
4. Repositories must unconditionally scope queries by `organization_id`.

---

## Alternatives Considered
- **Database-per-Tenant:** Maximum physical isolation, but high infrastructure overhead, complex connection pooling, and expensive schema migration lifecycles across hundreds of DB instances.
- **Schema-per-Tenant (Postgres Schemas):** Clean separation, but Drizzle ORM migrations become slow and complex when running hundreds of concurrent DDL migrations.

---

## Reason
Shared database with row-level discriminator columns provides the ideal balance of high operational simplicity, seamless migrations with Drizzle Kit, cost efficiency, and connection pool utilization.

---

## Consequences
- **Positive:** Single migration command updates all tenants simultaneously; efficient connection pooling; simple backups.
- **Negative / Risk:** High developer discipline is required. All queries must enforce `organization_id` filtering. Future phases will introduce PostgreSQL Row-Level Security (RLS) policies as a secondary defense-in-depth layer.
