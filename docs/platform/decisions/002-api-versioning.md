# ADR 002: API Versioning & Uniform REST Standards

**Date:** 2026-08-20  
**Status:** Accepted  
**Deciders:** Platform Architecture Team

---

## Context
TarunaERP must support web clients, mobile apps, POS terminals, and third-party integrations across multiple modules with consistent developer experience and backward compatibility.

---

## Decision
We adopt **URI-Based API Versioning** with a strict REST standard:
1. All public endpoints prefix with `/api/v1/:module/:resource`.
2. Standard response envelopes (`ApiSuccessResponse`, `ApiListResponse`, `ApiErrorResponse`).
3. Mandatory Zod validation on request body, query, and path parameters.
4. Tracing and context headers: `x-request-id`, `x-organization-id`, `Idempotency-Key`.

---

## Alternatives Considered
- **Header-based versioning (`Accept: application/vnd.tarunaerp.v1+json`):** Harder to test and inspect in browsers.
- **GraphQL:** High complexity for multi-tenant caching, file streaming, and fine-grained middleware.

---

## Reason
URI versioning provides immediate clarity, predictable routing, simple caching, and universal compatibility across all client types.

---

## Consequences
- **Positive:** Predictable client consumption, standardized error handling, simplified API gateways.
- **Negative:** Breaking API revisions require maintaining legacy route trees until deprecated.
