# Platform Frontend Architecture & Module Integration

**Date:** 2026-08-20  
**Status:** Approved Architecture Contract  
**Layer:** React Client Shell & Feature Slices

---

## 1. Frontend Ownership Boundary

The Frontend application cleanly delineates what is owned by the **Platform Shell** versus what is owned by **Domain Feature Modules**.

```
+---------------------------------------------------------------------------------------+
|                                    PLATFORM SHELL                                     |
|  +---------------------------------------------------------------------------------+  |
|  | Header: [Logo] [Org Switcher] [Global Search] [Notifications Bell] [User Avatar] |  |
|  +---------------------------------------------------------------------------------+  |
|  | Dynamic Sidebar  |  MAIN CONTENT AREA (Router Outlet)                           |  |
|  | (Permission      |  +--------------------------------------------------------+  |  |
|  |  Filtered        |  |                 BUSINESS MODULE PAGES                  |  |  |
|  |  Menus)          |  |  (CRM / Sales / Inventory / Purchase / Accounting / HR) |  |  |
|  |                  |  +--------------------------------------------------------+  |  |
|  +------------------+--------------------------------------------------------------+  |
|  | Global Providers: AuthContext | OrgContext | PermContext | QueryClient | Toast    |  |
+---------------------------------------------------------------------------------------+
```

### 1.1. Platform Shell Responsibilities
- **Application Shell & Layout:** Root `<MainLayout>`, `<Header>`, `<Sidebar>`, responsive drawer.
- **Organization Switcher:** Dropdown in the header allowing users to select/switch active tenant organization.
- **User Profile & Session:** Login, Register, Password Reset, User Avatar menu, session expiration handler.
- **Global Search:** Top bar search modal for cross-module lookup.
- **Notifications Hub:** Real-time bell popover showing in-app alerts with unread counter.
- **Global Preferences & Settings:** Dark/Light theme toggle, language/locale, system settings viewer.
- **Routing & Route Guards:** `<ProtectedRoute>`, `<PermissionGuard>`, lazy route mounting.
- **Network Interceptors:** Base Axios client auto-injecting Bearer JWT, `x-organization-id`, and handling 401 token refresh.

### 1.2. Business Module Responsibilities
- **Domain Pages & Views:** List views, detail screens, creation forms, kanban boards, data tables.
- **Feature State & Hooks:** TanStack React Query hooks, form state schemas (Zod).
- **Domain Components:** Line item tables, tax calculators, invoice preview modals.
- **Route Manifests:** Route tables exported from `features/[module]/routes.tsx`.

---

## 2. Dynamic Route Mounting Contract

Business modules define their routes in a dedicated `routes.tsx` using standard React Router conventions:

```tsx
// client/src/features/sales/routes.tsx
import { lazy } from 'react';
import { RouteObject } from 'react-router-dom';
import { PermissionGuard } from '@/app/providers/PermissionProvider';

const SalesOrdersPage = lazy(() => import('./pages/SalesOrdersPage'));
const CreateOrderPage = lazy(() => import('./pages/CreateOrderPage'));
const OrderDetailsPage = lazy(() => import('./pages/OrderDetailsPage'));

export const salesRoutes: RouteObject[] = [
  {
    path: 'sales',
    children: [
      {
        path: 'orders',
        element: (
          <PermissionGuard permission="sales.order.view">
            <SalesOrdersPage />
          </PermissionGuard>
        ),
      },
      {
        path: 'orders/new',
        element: (
          <PermissionGuard permission="sales.order.create">
            <CreateOrderPage />
          </PermissionGuard>
        ),
      },
      {
        path: 'orders/:id',
        element: (
          <PermissionGuard permission="sales.order.view">
            <OrderDetailsPage />
          </PermissionGuard>
        ),
      },
    ],
  },
];
```

---

## 3. Platform API Client & Interceptors Contract

All feature modules must fetch data through the unified Platform API client (`@/app/api/apiClient`) to ensure authentication tokens and organization headers are attached automatically:

```typescript
// client/src/app/api/apiClient.ts
import axios from 'axios';
import { env } from '@/app/config/env';

export const apiClient = axios.create({
  baseURL: `${env.API_URL}/api/v1`,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request Interceptor: Injects Token & Organization Context
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('auth_token');
  const activeOrgId = localStorage.getItem('active_org_id');

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  if (activeOrgId) {
    config.headers['x-organization-id'] = activeOrgId;
  }

  return config;
});

// Response Interceptor: Unwraps standard API response and handles 401
apiClient.interceptors.response.use(
  (response) => response.data, // Unwraps { success, data, meta }
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('auth_token');
      window.location.href = '/login';
    }
    return Promise.reject(error.response?.data?.error || error);
  }
);
```

---

## 4. UI Design System & Styling Rules

1. **CSS Variables for Consistency:** Use predefined design system variables (`var(--primary)`, `var(--bg-primary)`, `var(--text-secondary)`, `var(--radius-md)`) from `styles/` to support dark mode and tenant theming.
2. **Standard UI Primitives:** Reuse `@/components/ui/` (`Button`, `Input`, `Modal`, `Card`, `Badge`, `DataTable`) instead of creating redundant raw HTML inputs.
3. **No Hardcoded Navigation:** Never edit `Sidebar.tsx` directly. Navigation is dynamically derived from registered module manifests.
