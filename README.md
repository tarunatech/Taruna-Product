# TarunaERP - Enterprise Boilerplate

A scalable, production-grade enterprise boilerplate designed for modular full-stack development with **React + Vite** on the frontend and **Node.js + Express + Drizzle ORM** on the backend.

Both `client/` and `server/` are fully independent applications with their own configurations, dependencies, and lifecycle commands.

---

## 📁 Project Architecture

```
my-enterprise-project/
│
├── client/                      # Frontend Application (React + Vite + TS)
│   ├── public/
│   ├── src/
│   │   ├── app/                 # Core app setup (apiClient, providers, store, router, config)
│   │   ├── components/          # Shared components (layout, ui, widgets)
│   │   ├── features/            # Feature-sliced modules (auth, [feature-name])
│   │   ├── assets/              # Static media, icons
│   │   ├── lib/                 # Third-party wrappers (query client, etc.)
│   │   ├── utils/               # Helper utilities & formatters
│   │   ├── constants/           # Constants and route paths
│   │   ├── types/               # Global TypeScript definitions
│   │   ├── styles/              # Global CSS & Design Tokens
│   │   └── main.tsx             # Client entry point
│   ├── .env.example
│   ├── .gitignore
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
│
├── server/                      # Backend Application (Node.js + Express + Drizzle ORM + TS)
│   ├── src/
│   │   ├── config/              # Server configuration (env, cors)
│   │   ├── common/              # Cross-cutting concerns (auth, middleware, errors, responses, types, utils)
│   │   ├── database/            # Drizzle ORM connection, schemas, relations, migrations, seeders
│   │   ├── modules/             # Layered feature modules (auth, [feature-name])
│   │   ├── app.ts               # Express app configuration & middleware setup
│   │   └── server.ts            # Server entry point & listener
│   ├── tests/                   # Integration and unit tests
│   ├── .env.example
│   ├── .gitignore
│   ├── package.json
│   ├── tsconfig.json
│   └── drizzle.config.ts
│
├── API_DOCUMENTATION.md         # API Specification and Response Guidelines
├── ARCHITECTURE.md              # Architectural Guidelines & Coding Standards
├── DATABASE_SETUP.md            # Database, Migrations & Seeding Guide
├── README.md                    # Project Overview & Quickstart Guide
├── .env.example
├── .gitignore
└── package.json
```

---

## 🚀 Quick Start Guide

### Prerequisites
- **Node.js**: `v18.x` or `v20.x+`
- **npm** or **pnpm** or **yarn**
- **PostgreSQL**: Local instance or Docker container

---

### 1. Backend Setup (`server/`)

```bash
# Navigate to server directory
cd server

# Install dependencies
npm install

# Setup environment variables
cp .env.example .env

# Generate and run database migrations (Drizzle ORM)
npm run db:generate
npm run db:migrate

# (Optional) Seed the database with initial demo data
npm run db:seed

# Start development server
npm run dev
```
The server will start at `http://localhost:5000` (API endpoint: `http://localhost:5000/api/v1`).

---

### 2. Frontend Setup (`client/`)

```bash
# In a new terminal, navigate to client directory
cd client

# Install dependencies
npm install

# Setup environment variables
cp .env.example .env

# Start development server
npm run dev
```
The frontend will start at `http://localhost:5173`.

---

## 🛠️ Contributor Workflow

1. **Creating a Frontend Feature**:
   - Create a folder under `client/src/features/[your-feature-name]/`.
   - Implement `pages/`, `components/`, `hooks/`, `api/`, `schemas/`, `types/`, `routes.tsx`, and export via `index.ts`.
   - Register the feature routes inside `client/src/app/router/AppRouter.tsx`.

2. **Creating a Backend Feature Module**:
   - Create a folder under `server/src/modules/[your-feature-name]/`.
   - Follow the **Controller → Service → Repository** layered pattern.
   - Define Drizzle schema under `server/src/database/schema/[feature].ts`.
   - Register routes inside `server/src/app.ts`.

For detailed conventions, read [ARCHITECTURE.md](file:///e:/Codes/TarunaERP/ARCHITECTURE.md).

---

## 📜 Available Documentation

- 📕 [PROJECT_DOCUMENTATION.md](file:///e:/Codes/TarunaERP/docs/PROJECT_DOCUMENTATION.md) - **Master Platform & System Workflow Documentation (Complete Guide)**.
- 📘 [ARCHITECTURE.md](file:///e:/Codes/TarunaERP/ARCHITECTURE.md) - Architecture design principles and code patterns.
- 📙 [API_DOCUMENTATION.md](file:///e:/Codes/TarunaERP/API_DOCUMENTATION.md) - API endpoints and response structure.
- 📗 [DATABASE_SETUP.md](file:///e:/Codes/TarunaERP/DATABASE_SETUP.md) - Drizzle ORM setup, schema definitions, and migration guidelines.
- 📓 [docs/platform/](file:///e:/Codes/TarunaERP/docs/platform/) - Deep-dive platform architectural specifications (Module System, Event Bus, RBAC, Multi-Tenancy).
