# Phase 2 Initial Analysis: Identity, Authentication & Organization Context

**Date:** 2026-08-21  
**Status:** Completed Analysis  
**Milestone:** Phase 2 — Platform Identity Layer  
**Platform:** TarunaERP Modular Monolith

---

## 1. Overview of Existing Identity & Auth Infrastructure

A comprehensive search of the codebase was conducted across both backend and frontend to analyze the baseline authentication and user handling inherited from Phase 0 and Phase 1.

### 1.1 Backend State
- **User Database Schema (`server/src/database/schema/users.ts`):**
  - Current fields: `id` (UUID), `name` (text), `email` (text unique), `password` (text), `role` (enum: ADMIN, MANAGER, USER), `created_at`, `updated_at`.
  - Missing fields required for Phase 2: `password_hash` naming standard, `first_name`, `last_name`, `status` (`ACTIVE` | `INACTIVE` | `SUSPENDED`), `email_verified_at`, `last_login_at`.
  - Roles (`ADMIN`, `MANAGER`, `USER`) are hardcoded on the user table; Phase 2 decouples roles in preparation for Phase 3 RBAC.
- **Organization & Membership Database Schema:**
  - `organizations` and `organization_memberships` tables are not yet implemented in Drizzle ORM schemas.
  - Contract definitions exist in `server/src/platform/contracts/organization/organization.types.ts`.
- **Sessions & Token Storage:**
  - No `sessions` table exists in PostgreSQL.
  - Current tokens are simple monolithic stateless JWTs (`JWT_SECRET`, `JWT_EXPIRES_IN: 7d`) with no refresh token mechanism, no rotation, and no server-side revocation capability.
- **Authentication Utilities (`server/src/common/auth.ts`):**
  - Uses `bcryptjs` with `genSalt(10)` and `compare()`. Reusable for password hashing/verification.
  - Token generator produces single monolithic token with claims `{ userId, email, role }`.
- **Authentication Middleware (`server/src/common/middleware/auth.middleware.ts`):**
  - `authenticate`: Extracts `Bearer <token>`, verifies JWT, and attaches `req.user`.
  - `authorize`: Primitive role check based on `req.user.role`. Must be deprecated in favor of Phase 3 RBAC.
- **Organization Context Middleware:**
  - `req.context` exists on `Express.Request` interface (`server/src/common/types/express.d.ts`), but no middleware currently resolves or verifies membership against the database.
- **HTTP Cookies:**
  - `cookie-parser` is not yet installed/registered on the Express application; cookies cannot currently be read from HTTP requests.

### 1.2 Frontend State
- **API Client (`client/src/app/api/apiClient.ts`):**
  - Stores `auth_token` directly in `localStorage` and attaches it via an Axios request interceptor.
  - Response interceptor redirects on 401, but does not support silent refresh token rotation or request queueing.
- **Auth Features (`client/src/features/auth/`):**
  - Basic login and register UI components exist.
  - No stateful `AuthContext` or token rotation lifecycle handler.

---

## 2. Identified Security & Architectural Gaps

1. **Long-Lived Stateless Tokens in LocalStorage:**
   - Single JWT with 7-day expiry stored in `localStorage` makes credentials vulnerable to XSS token theft.
   - Requires transition to short-lived access tokens (e.g. 15 minutes) kept in client memory, coupled with cryptographically hashed refresh tokens stored in HttpOnly, SameSite cookies.
2. **Missing Token Rotation & Revocation:**
   - No mechanism exists to invalidate tokens upon logout, password change, or suspicious activity.
   - Missing `sessions` table to track refresh token hashes and device metadata (`ip_address`, `user_agent`, `last_used_at`).
3. **No Refresh Token Reuse Detection:**
   - If a rotated refresh token is leaked and presented again, the system currently cannot detect compromise.
4. **Missing Password Policy & Normalization:**
   - Emails are not normalized (lowercase, trimmed) before storage and query lookup.
   - Passwords lack centralized complexity enforcement (min 8 chars, uppercase, lowercase, digit, symbol).
5. **No Multi-Tenant Isolation Verification:**
   - Client can claim any identity; no backend middleware enforces that `req.auth.userId` actually belongs to the requested `x-organization-id`.
6. **Hardcoded User Roles on `users` Table:**
   - Role column on `users` conflicts with the multi-tenant architecture where a user may have different roles in different organizations.

---

## 3. Reusable Components from Phase 1

- **Centralized Configuration (`server/src/config/index.ts`):**
  - Ready to add auth token expiry settings and cookie configuration.
- **Database Connection & Transaction Pool (`server/src/database/db.ts`):**
  - Ready for multi-step atomic operations (e.g., Organization + Membership creation, Password change + Session revocation).
- **Standard Error Hierarchy (`server/src/common/errors/`):**
  - `UnauthorizedError`, `ForbiddenError`, `ConflictError`, `BadRequestError`, `NotFoundError`, and PostgreSQL error mapper (`23505`, `23503`).
- **Response Helper Utilities (`server/src/common/responses/apiResponse.ts`):**
  - `sendSuccess`, `sendCreated`, `sendList`, `sendError`.
- **Validation Middleware (`server/src/common/middleware/validation.middleware.ts`):**
  - Zod validation engine with structured error formatting.
- **Structured Logger (`server/src/common/utils/logger.ts`):**
  - Automatically redacts passwords, tokens, cookies, and secrets.

---

## 4. Phase 2 Implementation Roadmap

1. **Database Models & Migrations:**
   - `users`: ID, email, password_hash, first_name, last_name, status, email_verified_at, last_login_at, created_at, updated_at.
   - `organizations`: ID, name, slug, status, currency, timezone, created_at, updated_at.
   - `organization_memberships`: ID, organization_id, user_id, status, joined_at, created_at, updated_at (unique composite index on `[organization_id, user_id]`).
   - `sessions`: ID, user_id, refresh_token_hash, expires_at, revoked_at, created_at, last_used_at, ip_address, user_agent.
2. **Password & Token Security:**
   - Centralized `hashPassword()`, `verifyPassword()`, and Zod password complexity validator.
   - Access token issuance (15 min JWT, `{ sub, email, type: 'access' }`).
   - Refresh token issuance (cryptographically secure random token, stored as SHA-256 hash in DB, delivered in HttpOnly cookie).
   - Session revocation and token rotation with reuse detection.
3. **Platform Identity & Auth Endpoints:**
   - `POST /api/v1/auth/register` (transactional user creation with normalized email).
   - `POST /api/v1/auth/login` (authentication, session creation, cookie setting).
   - `POST /api/v1/auth/refresh` (cookie-based token rotation).
   - `GET /api/v1/auth/me` (safe user profile).
   - `POST /api/v1/auth/logout` (session revocation, cookie clearing).
   - `POST /api/v1/auth/logout-all` (revoke all active user sessions).
   - `POST /api/v1/auth/change-password` (verify old, set new, revoke sessions).
4. **Platform Organization Endpoints & Context Middleware:**
   - `POST /api/v1/organizations` (transactional creation of org + creator membership).
   - `GET /api/v1/organizations` (returns only organizations where user is an active member).
   - `requireAuth` middleware (verifies Bearer access token, sets `req.auth = { userId, email }`).
   - `requireOrganization` middleware (extracts `x-organization-id`, verifies active membership in DB, sets `req.context = { organizationId, userId, ... }`).
5. **Frontend Foundation:**
   - Axios interceptor with silent 401 refresh rotation and pending request queue.
   - React `AuthContext` managing authentication state in memory without sensitive localStorage tokens.
6. **Comprehensive Automated Test Suite:**
   - Full coverage for registration, login, token rotation, reuse detection, logout, password change, organization creation, and tenant isolation.
