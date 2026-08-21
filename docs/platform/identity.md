# Platform Identity & Authentication Architecture

**Date:** 2026-08-21  
**Status:** Approved Platform Standard  
**Layer:** Platform Identity Layer (`/api/v1/auth`)

---

## 1. Overview

The Platform Identity Layer provides authentication, user identity lifecycle management, session tracking, and cryptographic token issuance for TarunaERP. It establishes **"Who you are"** (`req.auth` and `req.user`), while organization context establishes **"Which tenant you are operating in"** (`req.context`).

> [!NOTE]
> Authorization and Role-Based Access Control (RBAC) are decoupled from identity and belong strictly to Phase 3.

---

## 2. Conceptual Identity Model

```
+----------------------------------------------------------------+
|                             USER                               |
|        (id, email, password_hash, first_name, last_name)       |
+----------------------------------------------------------------+
         |                                           |
         | 1:N                                       | 1:N
         v                                           v
+-----------------------------+             +--------------------+
|  ORGANIZATION MEMBERSHIPS   |             |      SESSIONS      |
|  (User <-> Organization)    |             |  (Refresh Tokens)  |
+-----------------------------+             +--------------------+
```

---

## 3. Core Database Models

### 3.1 `users` Table
Stores root user credentials and baseline status:

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | UUID | Primary Key | Stable unique user identifier |
| `email` | TEXT | Unique, Not Null | Lowercased, normalized email address |
| `password_hash` | TEXT | Not Null | Bcrypt hash with salt rounds >= 10 |
| `first_name` | TEXT | Not Null | User given name |
| `last_name` | TEXT | Not Null | User family name |
| `status` | TEXT | Default 'ACTIVE' | `ACTIVE`, `INACTIVE`, `SUSPENDED` |
| `email_verified_at` | TIMESTAMP | Nullable | Verification timestamp |
| `last_login_at` | TIMESTAMP | Nullable | Most recent successful login |
| `created_at` | TIMESTAMP | Default NOW() | Account creation time |
| `updated_at` | TIMESTAMP | Default NOW() | Last update timestamp |

### 3.2 `sessions` Table
Tracks refresh token lifecycles and device metadata for revocation and rotation:

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | UUID | Primary Key | Unique session identifier |
| `user_id` | UUID | FK -> `users.id` | Foreign key referencing user |
| `refresh_token_hash` | TEXT | Indexed, Not Null | SHA-256 hash of refresh token |
| `expires_at` | TIMESTAMP | Not Null | Session expiry time |
| `revoked_at` | TIMESTAMP | Nullable | Revocation timestamp (null if active) |
| `created_at` | TIMESTAMP | Default NOW() | Session inception timestamp |
| `last_used_at` | TIMESTAMP | Default NOW() | Most recent token rotation timestamp |
| `ip_address` | TEXT | Nullable | Client IP address |
| `user_agent` | TEXT | Nullable | Client User-Agent string |

---

## 4. Token & Session Lifecycle

### 4.1 Access Token (Short-Lived JWT)
- **Lifetime:** 15 minutes (`JWT_ACCESS_EXPIRES_IN`).
- **Storage:** Kept in client application memory.
- **Claims:**
  ```json
  {
    "sub": "018f23b1-...",
    "email": "user@tarunaerp.com",
    "type": "access",
    "iat": 1755750000,
    "exp": 1755750900
  }
  ```
- **Security Rule:** Sensitive data, passwords, and permissions are never embedded in the access JWT.

### 4.2 Refresh Token (Cryptographic Hex & Hashing)
- **Token Generation:** 64-character cryptographically secure random hex string.
- **Database Storage:** Only the SHA-256 hash is persisted in the `sessions` table. Raw refresh tokens are never stored in the database.
- **Client Delivery:** Delivered in an `HttpOnly`, `SameSite=Lax/Strict`, `Secure` (in production) cookie (`refreshToken`, path `/api/v1/auth`).

### 4.3 Refresh Token Rotation & Reuse Detection Flow

```
Client (401 on Access Token)
          │
          ▼
POST /api/v1/auth/refresh (Cookie: refreshToken=...)
          │
          ▼
Hash Incoming Token (SHA-256)
          │
          ▼
Lookup Session by Token Hash
          │
    ┌─────┴─────────────────────────┐
    │                               │
Session Not Found / Revoked?     Session Valid & Active?
    │                               │
    ▼                               ▼
[SECURITY ALERT]              Generate New Refresh Token
Refresh Token Reuse!          Hash New Token
Revoke ALL User Sessions!     Update Session (new hash, last_used_at)
Return 401 Unauthorized       Generate New Access Token
                              Set New HttpOnly Cookie
                              Return New Access Token
```

---

## 5. Password Security Standards

- **Hashing Algorithm:** `bcrypt` with minimum 10 salt rounds.
- **Centralized Complexity Policy:**
  - Minimum 8 characters, maximum 100 characters.
  - At least 1 uppercase letter (`[A-Z]`).
  - At least 1 lowercase letter (`[a-z]`).
  - At least 1 numeric digit (`[0-9]`).
  - At least 1 special character (`[@$!%*?&#^_\-+=<>~...]`).
- **Redaction Rule:** Password hashes and raw passwords are never logged, never returned in API payloads, and excluded from serialization mappers.

---

## 6. Authentication API Endpoints Reference

### 6.1 `POST /api/v1/auth/register`
Creates a new user record with normalized email.

- **Request Body:**
  ```json
  {
    "email": "user@example.com",
    "password": "StrongPassword123!",
    "firstName": "John",
    "lastName": "Doe"
  }
  ```
- **Response (`201 Created`):**
  ```json
  {
    "success": true,
    "statusCode": 201,
    "data": {
      "id": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
      "email": "user@example.com",
      "firstName": "John",
      "lastName": "Doe",
      "status": "ACTIVE",
      "createdAt": "2026-08-21T05:00:00.000Z"
    },
    "message": "User registered successfully"
  }
  ```

### 6.2 `POST /api/v1/auth/login`
Authenticates credentials, creates a session, sets `refreshToken` cookie, and returns access token.

- **Request Body:**
  ```json
  {
    "email": "user@example.com",
    "password": "StrongPassword123!"
  }
  ```
- **Response (`200 OK` + `Set-Cookie: refreshToken=...; HttpOnly; Path=/api/v1/auth`):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "data": {
      "user": {
        "id": "f47ac10b-...",
        "email": "user@example.com",
        "firstName": "John",
        "lastName": "Doe",
        "status": "ACTIVE"
      },
      "accessToken": "eyJhbGciOiJIUzI1NiIsIn..."
    },
    "message": "Login successful"
  }
  ```

### 6.3 `POST /api/v1/auth/refresh`
Performs refresh token rotation and issues a new access token.

### 6.4 `GET /api/v1/auth/me`
Requires `Authorization: Bearer <accessToken>`. Returns the safe user profile.

### 6.5 `POST /api/v1/auth/logout`
Revokes the caller's active session in the database and clears the refresh cookie.

### 6.6 `POST /api/v1/auth/logout-all`
Requires `requireAuth`. Revokes all active sessions for the user across all devices.

### 6.7 `POST /api/v1/auth/change-password`
Requires `requireAuth`. Verifies the current password, updates the password hash, and atomically revokes all existing sessions.
