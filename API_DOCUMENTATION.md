# REST API Specification

Base URL: `http://localhost:5000/api/v1`

---

## 🔒 Authentication Flow

- Protected endpoints require the `Authorization` header with a Bearer token:
  ```
  Authorization: Bearer <jwt_token>
  ```
- Public endpoints: Login, Register, Health check.

---

## 📑 Core Endpoints

### 1. Health & Status

#### `GET /health`
Returns the status of the server and database connectivity.

**Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Server is healthy",
  "data": {
    "status": "UP",
    "uptime": 124.5,
    "timestamp": "2026-08-20T14:00:00.000Z"
  }
}
```

---

### 2. Authentication (`/api/v1/auth`)

#### `POST /api/v1/auth/register`
Register a new user account.

**Request Body:**
```json
{
  "name": "Jane Doe",
  "email": "jane@example.com",
  "password": "SecurePassword123!"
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
      "id": "usr_94b1a4f0",
      "name": "Jane Doe",
      "email": "jane@example.com",
      "role": "USER",
      "createdAt": "2026-08-20T14:00:00.000Z"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

#### `POST /api/v1/auth/login`
Authenticate existing user.

**Request Body:**
```json
{
  "email": "jane@example.com",
  "password": "SecurePassword123!"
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
      "id": "usr_94b1a4f0",
      "name": "Jane Doe",
      "email": "jane@example.com",
      "role": "USER"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

#### `GET /api/v1/auth/me` *(Protected)*
Retrieve current authenticated user session.

**Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Session retrieved",
  "data": {
    "id": "usr_94b1a4f0",
    "name": "Jane Doe",
    "email": "jane@example.com",
    "role": "USER"
  }
}
```

---

### 3. Feature Slice Example (`/api/v1/features`)

#### `GET /api/v1/features` *(Protected)*
Fetch paginated feature items.

**Query Parameters:**
- `page` (optional, default: `1`)
- `limit` (optional, default: `10`)
- `search` (optional)

**Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Items fetched successfully",
  "data": {
    "items": [
      {
        "id": "feat_123",
        "title": "ERP Inventory Module",
        "description": "Stock tracking and purchase orders",
        "status": "ACTIVE",
        "createdAt": "2026-08-20T14:00:00.000Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 10,
      "total": 1,
      "totalPages": 1
    }
  }
}
```

#### `POST /api/v1/features` *(Protected)*
Create a new feature item.

**Request Body:**
```json
{
  "title": "ERP Inventory Module",
  "description": "Stock tracking and purchase orders",
  "status": "ACTIVE"
}
```
