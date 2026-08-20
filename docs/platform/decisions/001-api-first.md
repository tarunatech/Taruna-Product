# ADR 001: API-First Architecture & Uniform REST Standards

**Date:** 2026-08-20  
**Status:** Accepted  
**Deciders:** Platform Architecture Team

---

## Context
TarunaERP is designed as a multi-developer, modular Business OS supporting web clients, mobile apps, POS terminals, and third-party integrations. Different module teams (CRM, Sales, Inventory) require a predictable, consistent contract for building and consuming endpoints.

---

## Decision
We adopt an **API-First RESTful architecture** standardized at `/api/v1/:module/:resource`. Every endpoint must:
1. Enforce strict Zod schema validation on request payload, query, and params.
2. Return uniform JSON envelopes (`{ success: true, data: ..., meta: ... }` on success, `{ success: false, error: { code, message, details } }` on error).
3. Transmit standardized headers (`x-request-id`, `x-organization-id`, `Idempotency-Key`).

---

## Alternatives Considered
- **GraphQL:** Flexible client querying, but introduces higher complexity for multi-tenant caching, granular RBAC middleware, and file upload streams across independent teams.
- **gRPC / tRPC:** High internal performance, but limits third-party webhook integrations and standard HTTP caching.

---

## Reason
REST over JSON is universally understood, simple to secure, highly debuggable, and easily integrated with external webhooks, mobile apps, and micro-frontends.

---

## Consequences
- **Positive:** Consistent developer experience, simplified frontend interceptors, automated API documentation, easy mobile client integration.
- **Negative:** List endpoints must adhere strictly to pagination, filtering, and sorting conventions to avoid over-fetching.
