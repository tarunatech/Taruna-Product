# Enterprise Architecture Guidelines

This document outlines the architectural patterns, folder conventions, and coding standards used across the **TarunaERP** boilerplate. All contributors should adhere to these conventions.

---

## 🏛️ High-Level Design Principles

1. **Separation of Concerns**: Business logic, data access, HTTP handling, and validation are strictly separated.
2. **Feature-Sliced Frontend**: Frontend is organized by business domains (`features/`) rather than by technical categories alone.
3. **Layered Backend Architecture**: Backend strictly follows `Route -> Controller -> Service -> Repository -> Database`.
4. **Single Source of Truth**: All environment variables and schemas are validated using **Zod**.
5. **Standardized Responses**: Every API returns a consistent JSON payload structure.

---

## 💻 Client Architecture (`client/`)

The client is built with **React**, **TypeScript**, and **Vite**.

```
client/src/
├── app/                         # App-wide orchestrators
│   ├── api/                     # Base Axios instance with JWT interceptors
│   ├── providers/               # Context providers (QueryClient, Auth, Theme)
│   ├── store/                   # Global state (Zustand/Context)
│   ├── router/                  # React Router definitions and route guards
│   └── config/                  # Validated environment configuration
│
├── components/                  # Cross-feature reusable components
│   ├── layout/                  # MainLayout, Sidebar, Navbar, Footer
│   ├── ui/                      # Pure UI primitives (Button, Input, Modal, Card, Badge)
│   └── widgets/                 # Composite UI blocks (StatsCard, DataTable)
│
├── features/                    # Domain-driven feature slices
│   └── [feature-name]/
│       ├── pages/               # Page components mounted by router
│       ├── modules/             # Feature-specific state/slices
│       ├── components/          # Feature-specific presentational components
│       ├── hooks/               # Feature-specific custom React hooks
│       ├── api/                 # Feature-specific API client calls
│       ├── schemas/             # Form validation schemas (Zod)
│       ├── types/               # TypeScript interfaces & DTOs
│       ├── routes.tsx           # Feature route definitions
│       └── index.ts             # Public API of the feature
│
├── assets/                      # Static assets (images, svg, fonts)
├── lib/                         # External library configurations (e.g. React Query)
├── utils/                       # Pure utility functions and formatters
├── constants/                   # Static constants, navigation links, roles
├── types/                       # Shared TypeScript definitions
└── styles/                      # Global CSS, theme variables, reset
```

### Adding a New Frontend Feature Checklist:
1. Create `client/src/features/<feature-name>/`.
2. Define TypeScript types in `types/<feature-name>.types.ts`.
3. Create Zod schemas in `schemas/<feature-name>.schema.ts`.
4. Create API fetchers in `api/<feature-name>.api.ts`.
5. Create UI components & pages.
6. Export router elements from `routes.tsx`.
7. Import and mount `featureRoutes` in `client/src/app/router/AppRouter.tsx`.

---

## ⚙️ Server Architecture (`server/`)

The backend is built with **Node.js**, **Express**, **TypeScript**, and **Drizzle ORM**.

```
server/src/
├── config/                      # Server configuration
│   ├── env.ts                   # Type-safe environment validation (Zod)
│   └── cors.ts                  # CORS whitelist options
│
├── common/                      # Shared cross-cutting concerns
│   ├── auth.ts                  # Password hashing & JWT generation/verification
│   ├── middleware/              # Global middleware (auth, error, validate)
│   ├── errors/                  # Custom AppError classes
│   ├── responses/               # Standardized API response formatters
│   ├── constants/               # HTTP status codes and error messages
│   ├── types/                   # Express custom request type definitions
│   └── utils/                   # Server utility functions & logger
│
├── database/                    # Persistence layer
│   ├── schema/                  # Drizzle ORM table definitions
│   ├── relations/               # Table relationship mappings
│   ├── db.ts                    # Database connection pool
│   ├── migrate.ts               # Migration runner script
│   └── seed.ts                  # Development seeder
│
└── modules/                     # Vertical domain slices
    └── [feature-name]/
        ├── controllers/         # HTTP request/response handler
        ├── services/            # Core business logic
        ├── repositories/        # Database queries (Drizzle ORM)
        ├── routes/              # Express Router definitions
        ├── validators/          # Zod request validation schemas
        ├── dto/                 # Data Transfer Objects
        ├── mappers/             # Entity to DTO transformation
        ├── types/               # Module-specific TypeScript types
        ├── middleware/          # Module-specific middleware (optional)
        ├── utils/               # Module-specific helper functions (optional)
        └── index.ts             # Module router export
```

### Layer Responsibilities

1. **Routes (`routes/`)**: Define HTTP verbs, endpoint paths, and attach validation & auth middleware.
2. **Validators (`validators/`)**: Zod schemas validating `req.body`, `req.query`, and `req.params`.
3. **Controllers (`controllers/`)**: Extract inputs, invoke services, and pass results to `ApiResponse`.
4. **Services (`services/`)**: Implement business rules, calculations, authorization logic, and transactions.
5. **Repositories (`repositories/`)**: Execute database queries using Drizzle ORM.
6. **Mappers (`mappers/`)**: Transform database records into safe response DTOs (e.g. omitting password hashes).

---

## 🛡️ Error Handling Strategy

Never return raw errors or unhandled exceptions to the client. Always throw `AppError` or its subclasses:

```typescript
import { NotFoundError, BadRequestError, UnauthorizedError } from '@/common/errors/AppError';

// In Service:
if (!item) {
  throw new NotFoundError('Requested item does not exist');
}
```

The global `error.middleware.ts` catches all errors and formats them into a standardized error response.

---

## 📦 API Response Standard

All API endpoints must return a consistent JSON payload:

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Operation successful",
  "data": { ... },
  "timestamp": "2026-08-20T14:00:00.000Z"
}
```

For errors:
```json
{
  "success": false,
  "statusCode": 400,
  "message": "Validation error",
  "errors": [
    { "field": "email", "message": "Invalid email address" }
  ],
  "timestamp": "2026-08-20T14:00:00.000Z"
}
```
