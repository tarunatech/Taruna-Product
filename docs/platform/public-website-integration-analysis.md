# Public Website Integration Analysis

**Document:** `docs/platform/public-website-integration-analysis.md`  
**Date:** 2026-08-25  
**Status:** Approved Integration Plan  
**Target:** TarunaERP Client Architecture & Public Marketing Website Integration  

---

## 1. Existing Frontend Architecture

The existing frontend application in `client/` is a modern single-page application built on:
- **Core:** React 18.3 (`react`, `react-dom`) + TypeScript 5.6.
- **Build Tool:** Vite 5.4 with `@vitejs/plugin-react` and path alias `@` mapping to `client/src`.
- **State Management & Data Fetching:** `@tanstack/react-query` 5.59 (`QueryClientProvider` wrapped in `AppProviders`).
- **HTTP Client:** Axios 1.7.7 configured in `@/app/api/apiClient.ts` with in-memory access token storage, request interceptor attaching Bearer token and `x-organization-id`, and response interceptor supporting silent token refresh via HttpOnly cookies (`/api/v1/auth/refresh`).
- **Icons & Primitives:** `lucide-react`, custom UI components in `@/components/ui/` (`Button`, `Card`, `Badge`, `Input`, `Modal`).
- **Styling:** CSS variables in `client/src/styles/index.css` supporting dark mode design tokens (`--bg-primary: #0b0f19`, `--primary: #3b82f6`, `--text-primary: #f9fafb`, etc.).

---

## 2. Existing Routing Architecture

- **Router:** `react-router-dom` v6 (`createBrowserRouter`, `RouterProvider` inside `AppRouter.tsx`).
- **Current Route Tree:**
  - `/login`: Public-only route rendering `LoginPage`.
  - `/register`: Public-only route rendering `RegisterPage`.
  - `/`: Protected root route wrapping `ProtectedRoute` and `MainLayout`, immediately redirecting `/` to `/dashboard`.
  - `/dashboard`: Renders `DashboardHome` with `StatsCard` widgets.
  - `/features` & `/features/:id`: Dynamic business module routes (`featureRoutes`).
  - `/settings`: System settings view.
  - `*`: Catch-all redirecting to `/login`.
- **Route Constants:** Defined in `client/src/constants/routes.ts`.

---

## 3. Existing Design System

- **Typography:** `Inter` (sans-serif) and `Outfit` (headings) imported from Google Fonts in `client/index.html`.
- **Theme Variables:** Defined in `client/src/styles/index.css`:
  - Backgrounds: `--bg-primary` (`#0b0f19`), `--bg-secondary` (`#111827`), `--bg-card` (`#1f2937`), `--bg-hover` (`#374151`).
  - Text: `--text-primary` (`#f9fafb`), `--text-secondary` (`#9ca3af`), `--text-muted` (`#6b7280`).
  - Brand & Status: `--primary` (`#3b82f6`), `--primary-hover` (`#2563eb`), `--success` (`#10b981`), `--warning` (`#f59e0b`), `--danger` (`#ef4444`).
  - Radii: `--radius-sm` (`6px`), `--radius-md` (`10px`), `--radius-lg` (`14px`).
- **Public Marketing Website Brand Tokens:**
  - Primary: `#2563EB`
  - Primary Dark: `#1E40AF`
  - Background: `#F8FAFC`
  - Surface: `#FFFFFF`
  - Primary Text: `#0F172A`
  - Secondary Text: `#64748B`
  - Border: `#E2E8F0`
  - Success: `#16A34A`
  - Warning: `#F59E0B`
  - Danger: `#DC2626`
  These tokens will be integrated into the public site theme stylesheet (`public-theme.css`) to ensure visual harmony without breaking the authenticated dark app interface.

---

## 4. Existing Reusable Components

- `@/components/ui/Button`: Supports `primary`, `secondary`, `danger`, `ghost`, `outline` variants, sizes `sm`, `md`, `lg`, and loading states.
- `@/components/ui/Card`: Card container with title, subtitle, action slots.
- `@/components/ui/Badge`: Variant badges (`default`, `success`, `warning`, `danger`, `info`).
- `@/components/ui/Input`: Form input component with label, error display, and helper text.
- `@/components/ui/Modal`: Accessible overlay dialog modal.
- `@/components/widgets/StatsCard`: Metric KPI card with trend change and icons.
- `@/components/widgets/DataTable`: Tabular data grid with pagination support.

---

## 5. Existing Authentication Flow

- **Session Handling:** `useAuth` hook uses TanStack Query to perform an initial silent refresh check against `/api/v1/auth/refresh`. If successful, the in-memory token is populated and `authStatus` becomes `authenticated`.
- **Token Storage:** In-memory access token (no localStorage storage of raw JWTs to prevent XSS), HttpOnly refresh cookie in browser.
- **Route Protection:**
  - `ProtectedRoute`: Checks `isAuthenticated`. If false, redirects to `/login`.
  - `PublicOnlyRoute`: Checks `isAuthenticated`. If true, redirects to `/dashboard`.
- **Auth Actions:** `login`, `register`, `logout`, `logoutAll`, `changePassword` mutations with query cache invalidation.

---

## 6. Existing Authenticated Layout

- `MainLayout`: Composed of `Header` (topbar with organization toggle and logout button) and `Sidebar` (collapsible navigation bar with NavLinks to `/dashboard`, `/features`, `/settings`) with a scrollable `<main>` viewport.
- Delineated boundary: Authenticated ERP shell wraps business module routes.

---

## 7. Existing Dependencies

- Production dependencies: `@tanstack/react-query`, `axios`, `clsx`, `lucide-react`, `react`, `react-dom`, `react-router-dom`, `tailwind-merge`, `zod`.
- Dev dependencies: `@types/node`, `@types/react`, `@types/react-dom`, `@vitejs/plugin-react`, `typescript`, `vite`.
- No additional heavyweight libraries required; public website will utilize React components, Lucide icons, and modern CSS.

---

## 8. Recommended Public-Site Integration Strategy

1. **Folder Organization (`client/src/public-site/`):**
   ```
   client/src/public-site/
   ├── components/
   │   ├── PublicNavbar.tsx
   │   ├── PublicFooter.tsx
   │   ├── SeoHead.tsx
   │   └── mockups/
   │       ├── DashboardPreview.tsx
   │       ├── KpiCard.tsx
   │       ├── SalesChartPreview.tsx
   │       ├── RecentOrdersPreview.tsx
   │       └── InventoryPreview.tsx
   ├── sections/
   │   ├── HeroSection.tsx
   │   ├── ModuleOverview.tsx
   │   ├── PlatformArchitecture.tsx
   │   ├── BusinessWorkflow.tsx
   │   ├── ApiFirstSection.tsx
   │   ├── ExtensibilitySection.tsx
   │   ├── IndustrySolutions.tsx
   │   ├── AutomationSection.tsx
   │   ├── SecuritySection.tsx
   │   ├── WhyTarunaERP.tsx
   │   ├── PricingSection.tsx
   │   └── FinalCTA.tsx
   ├── pages/
   │   ├── LandingPage.tsx
   │   ├── PlatformPage.tsx
   │   ├── SolutionsPage.tsx
   │   ├── IndustriesPage.tsx
   │   ├── PricingPage.tsx
   │   ├── ResourcesPage.tsx
   │   └── ContactPage.tsx
   ├── layouts/
   │   └── PublicLayout.tsx
   ├── data/
   │   ├── modulesData.ts
   │   ├── workflowData.ts
   │   ├── industriesData.ts
   │   ├── pricingData.ts
   │   ├── securityData.ts
   │   └── navigationData.ts
   └── styles/
       └── public-site.css
   ```
2. **Layout Separation:**
   - Public pages use `PublicLayout` (containing `PublicNavbar`, main content wrapper, and `PublicFooter`).
   - Authenticated application retains `MainLayout` (with ERP `Header`, `Sidebar`, and organization switcher).
3. **Route Integration in `AppRouter.tsx`:**
   - Public pages mounted directly at root (`/`, `/platform`, `/solutions`, `/industries`, `/pricing`, `/resources`, `/contact`).
   - Auth pages (`/login`, `/register`) remain as `PublicOnlyRoute`.
   - Authenticated ERP routes (`/dashboard`, `/features`, `/settings`, and alias `/app/*`) remain protected under `ProtectedRoute` and `MainLayout`.
   - When an unauthenticated visitor accesses `/`, they see the Public Landing Page instead of an automatic redirect to `/login`.
   - When an unauthenticated visitor tries to access `/dashboard` or `/features`, they are safely redirected to `/login`.

---

## 9. Potential Conflicts with Existing Routes & Resolutions

- **Conflict:** Previously, `/` redirected immediately to `/dashboard` inside `ProtectedRoute`.
- **Resolution:** Change `/` to render `PublicLayout` with `LandingPage`. Move the root protected layout to match both `/dashboard`, `/features`, `/settings` and optionally `/app` so existing deep links work without interruption.
- **Conflict:** Catch-all `*` previously redirected unconditionally to `/login`.
- **Resolution:** For public visitors, unrecognized routes can redirect to `/` or a public 404 page, while keeping `/login` easily accessible.
- **Conflict:** CSS theme pollution between light public marketing site and dark authenticated ERP dashboard.
- **Resolution:** Scope public marketing site styles under `.taruna-public-site` wrapper or custom CSS variables so the authenticated dark theme in `MainLayout` remains untouched.

---

## 10. Files to be Created & Modified

### New Files:
- `client/src/public-site/styles/public-site.css`
- `client/src/public-site/data/*.ts`
- `client/src/public-site/layouts/PublicLayout.tsx`
- `client/src/public-site/components/PublicNavbar.tsx`
- `client/src/public-site/components/PublicFooter.tsx`
- `client/src/public-site/components/SeoHead.tsx`
- `client/src/public-site/components/mockups/*.tsx`
- `client/src/public-site/sections/*.tsx` (12 sections)
- `client/src/public-site/pages/*.tsx` (7 pages)
- `docs/platform/public-website.md`

### Modified Files:
- `client/src/constants/routes.ts` (Add public website routes)
- `client/src/app/router/AppRouter.tsx` (Mount public routes and maintain authenticated routes)
- `docs/platform/developer-guide.md` (Add public website vs app lifecycle section)
