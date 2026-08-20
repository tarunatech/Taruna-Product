# Database Setup & Migrations Guide

The backend uses **Drizzle ORM** with **PostgreSQL** (with easy configuration for other SQL databases).

---

## 🛠️ Configuration

Database connection settings are configured in `server/.env`:

```env
DATABASE_URL=postgres://postgres:postgres@localhost:5432/taruna_erp_dev
```

Drizzle configuration file is located at `server/drizzle.config.ts`.

---

## 🗄️ Database Schema Structure

Schemas are stored in `server/src/database/schema/`:
- `users.ts` - User accounts, roles, hashed passwords, timestamps
- `features.ts` - Example feature entities demonstrating relational patterns
- `index.ts` - Unified schema export

Relations are defined in `server/src/database/relations/`:
- `users.relations.ts`
- `index.ts`

---

## 🚀 Migration Commands

All database commands must be run from the `server/` directory:

```bash
cd server
```

### 1. Generate Migrations from Schema Changes
Whenever you modify files in `src/database/schema/`, generate the SQL migration:
```bash
npm run db:generate
```
This generates SQL migration files inside the `server/drizzle/` directory.

### 2. Apply Migrations to Database
Run pending migrations against your target PostgreSQL database:
```bash
npm run db:migrate
```

### 3. Push Schema Directly (Prototyping)
To sync your schema directly to the database without generating SQL migration files (useful during rapid local development):
```bash
npm run db:push
```

### 4. Drizzle Studio (Visual DB GUI)
Open the Drizzle Studio interactive web UI to inspect and edit records directly in your browser:
```bash
npm run db:studio
```

### 5. Seed Database
Populate the database with initial admin users and sample data:
```bash
npm run db:seed
```

---

## 💡 Adding a New Table (Workflow for Contributors)

1. Create `server/src/database/schema/[tableName].ts`:
   ```typescript
   import { pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

   export const orders = pgTable('orders', {
     id: uuid('id').defaultRandom().primaryKey(),
     orderNumber: text('order_number').notNull().unique(),
     createdAt: timestamp('created_at').defaultNow().notNull(),
   });
   ```
2. Export it in `server/src/database/schema/index.ts`.
3. If relations exist, add them in `server/src/database/relations/orders.relations.ts` and re-export in `relations/index.ts`.
4. Run `npm run db:generate` followed by `npm run db:migrate`.
