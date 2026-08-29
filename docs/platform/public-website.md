# TarunaERP Public Marketing Website

**Document:** `docs/platform/public-website.md`  
**Date:** 2026-08-25  
**Status:** Implemented Architecture & Component Specification  
**Layer:** Public Client Shell & Marketing Experiences  

---

## 1. Executive Summary

TarunaERP features two clearly demarcated frontend experiences inside a single React SPA architecture:
1. **Public Marketing Website:** High-conversion, brand-consistent marketing portal communicating platform capabilities, modular architecture, business workflows, pricing tiers, industry solutions, and developer resources.
2. **Authenticated Enterprise Application:** Secure multi-tenant ERP desktop shell with organization switching, RBAC route gating, business feature pages, and real-time backend state synchronization.

---

## 2. Route Architecture & Lifecycle

```
                                    +-----------------------------------------+
                                    |              Browser URL                |
                                    +-----------------------------------------+
                                                         |
                         +-------------------------------+-------------------------------+
                         |                                                               |
                Public Marketing Pages                                        Authentication Entry
            (/, /platform, /solutions, etc.)                                    (/login, /register)
                         |                                                               |
                         v                                                               v
                 <PublicLayout>                                                  <PublicOnlyRoute>
             +-----------------------+                                                   |
             |     PublicNavbar      |                                                   v
             +-----------------------+                                            <LoginPage /> /
             |    Page Section(s)    |                                           <RegisterPage />
             |  (e.g., LandingPage)  |                                                   |
             +-----------------------+                                                   | (Successful Auth)
             |     PublicFooter      |                                                   v
             +-----------------------+                                       +-----------------------+
                                                                             |  <ProtectedRoute>     |
                                                                             |    <MainLayout>       |
                                                                             |      /dashboard       |
                                                                             |      /features        |
                                                                             |      /settings        |
                                                                             +-----------------------+
```

### Route Table
| Route | Access | Component | Purpose |
| :--- | :--- | :--- | :--- |
| `/` | Public | `<LandingPage />` | Main conversion landing page with all 12 core marketing sections |
| `/platform` | Public | `<PlatformPage />` | Detailed breakdown of event bus, module registry, and tenant isolation |
| `/solutions` | Public | `<SolutionsPage />` | Deep dive into CRM, Sales, Inventory, Purchasing, Finance, and HR |
| `/industries` | Public | `<IndustriesPage />` | Sector blueprints (Manufacturing, Distribution, Retail, Trading, Services) |
| `/pricing` | Public | `<PricingPage />` | Transparent pricing plans with feature matrix and FAQs |
| `/resources` | Public | `<ResourcesPage />` | Developer docs, API explorer, extension guides, and whitepapers |
| `/contact` | Public | `<ContactPage />` | Lead capture form and direct contact channels |
| `/login` | Public Only | `<LoginPage />` | Authenticates user; redirects to `/dashboard` upon success |
| `/register` | Public Only | `<RegisterPage />` | Registers tenant/user; connects to auth system |
| `/dashboard` | Authenticated | `<DashboardHome />` | Core ERP Overview dashboard with KPI widgets |
| `/features` | Authenticated | `<FeatureListPage />` | Mounted dynamic business feature modules |
| `/settings` | Authenticated | `<SystemSettings />` | Organization preferences and RBAC settings |
| `/app/*` | Authenticated | `<MainLayout />` | Alias route tree ensuring backward-compatible deep links |

---

## 3. Design System & Brand Palette

The public website adopts the established TarunaERP design tokens scoped cleanly under `.taruna-public-site` in `client/src/public-site/styles/public-site.css`:

```css
:root {
  --pub-primary: #2563eb;          /* Brand Blue */
  --pub-primary-dark: #1e40af;     /* Deep Blue Accent */
  --pub-primary-light: #eff6ff;    /* Soft Tint Background */
  --pub-primary-border: #bfdbfe;   /* Accent Border */
  
  --pub-bg: #f8fafc;               /* Page Canvas */
  --pub-surface: #ffffff;          /* Card & Navbar Background */
  --pub-surface-alt: #f1f5f9;      /* Alt Section Canvas */
  
  --pub-text: #0f172a;             /* Primary Text */
  --pub-text-muted: #64748b;       /* Secondary Body Text */
  --pub-text-light: #94a3b8;       /* Subtle Metadata Text */
  
  --pub-border: #e2e8f0;           /* Clean Separation Borders */
  --pub-border-subtle: #f1f5f9;
  
  --pub-success: #16a34a;          /* Success Status */
  --pub-warning: #f59e0b;          /* Roadmap / Coming Soon */
  --pub-danger: #dc2626;           /* Destructive */
}
```

---

## 4. Component Structure & Modularity

The public website code is completely decoupled from authenticated application code and lives under `client/src/public-site/`:

```
client/src/public-site/
├── components/
│   ├── SeoHead.tsx                      # Dynamic title & meta description manager
│   ├── PublicNavbar.tsx                 # Sticky navigation bar with mobile drawer
│   ├── PublicFooter.tsx                 # 6-column categorical footer with legal links
│   └── mockups/
│       ├── DashboardPreview.tsx         # Responsive interactive product mockup frame
│       ├── KpiCard.tsx                  # Marketing KPI metrics display
│       ├── SalesChartPreview.tsx        # Revenue growth CSS bar chart
│       ├── RecentOrdersPreview.tsx      # Real-time order stream feed
│       └── InventoryPreview.tsx         # Multi-warehouse stock level progress bars
├── sections/
│   ├── HeroSection.tsx                  # Top conversion hero with live dashboard preview
│   ├── ModuleOverview.tsx               # 6 modular domain cards with status pills
│   ├── PlatformArchitecture.tsx         # 5-layer engineering stack visual
│   ├── BusinessWorkflow.tsx             # 8-step connected operational pipeline
│   ├── ApiFirstSection.tsx              # REST API snippet and multi-channel connectors
│   ├── ExtensibilitySection.tsx         # Extension framework and custom plugins
│   ├── IndustrySolutions.tsx            # 6 vertical industry solution blueprints
│   ├── AutomationSection.tsx            # Visual trigger-condition-action rule diagram
│   ├── SecuritySection.tsx              # 6 verified platform security foundations
│   ├── WhyTarunaERP.tsx                 # 6 core enterprise differentiators
│   ├── PricingSection.tsx               # 4-tier pricing matrix with CTA actions
│   └── FinalCTA.tsx                     # High-conversion gradient bottom banner
├── pages/
│   ├── LandingPage.tsx                  # Composition of all 12 marketing sections
│   ├── PlatformPage.tsx                 # Dedicated technical foundation page
│   ├── SolutionsPage.tsx                # Dedicated solutions and module deep-dive
│   ├── IndustriesPage.tsx               # Dedicated industry vertical blueprints
│   ├── PricingPage.tsx                  # Dedicated pricing packages and FAQ section
│   ├── ResourcesPage.tsx                # Developer guide and documentation hub
│   └── ContactPage.tsx                  # Lead capture and sales inquiry form
├── layouts/
│   └── PublicLayout.tsx                 # Common shell for all public routes
├── data/
│   ├── modulesData.ts                   # Centralized module definitions
│   ├── workflowData.ts                  # Workflow stage steps
│   ├── industriesData.ts                # Vertical industry data
│   ├── pricingData.ts                   # Pricing tiers and feature lists
│   ├── securityData.ts                  # Verified security guarantees
│   └── navigationData.ts                # Header and footer navigation links
└── styles/
    └── public-site.css                  # Scoped tokens and responsive utility styles
```

---

## 5. Security & Truth-in-Marketing Standards

In strict accordance with platform boundaries:
1. **No Authenticated API Leaks:** The public site uses static/mock data for dashboard visuals and never executes authenticated API requests.
2. **Accurate Roadmap Labeling:** Unimplemented domain modules (CRM, Inventory, Purchase, Accounting, HR, Plugin Marketplace, Workflow Engine) are explicitly marked with `Coming Soon` or `Roadmap` badges.
3. **Verified Security Claims:** Security representations reflect only implemented platform guarantees (In-Memory JWT Tokens, HttpOnly refresh cookies, RBAC, tenant organization isolation, dynamic permission catalog, immutable audit trail).
4. **Seamless Authentication Boundary:** All "Start Free", "Get Started", and "Login" action buttons link directly to existing authentication flows (`/register`, `/login`) without duplicating authentication logic.
