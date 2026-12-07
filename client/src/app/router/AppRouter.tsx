import React from 'react';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { MainLayout } from '@/components/layout/MainLayout';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { RegisterPage } from '@/features/auth/pages/RegisterPage';
import { ModuleSelectionPage } from '@/features/auth/pages/ModuleSelectionPage';
import { onboardingRoutes } from '@/features/onboarding/routes';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { featureRoutes } from '@/features/[feature-name]/routes';
import { crmRoutes } from '@/features/crm/routes';
import { salesRoutes } from '@/features/sales/routes';
import { hrRoutes } from '@/features/hr/routes';
import { purchaseRoutes } from '@/features/purchase/routes';
import { platformRoutes } from '@/features/platform/routes';
import { SettingsPage } from '@/features/platform/modules/settings/pages/SettingsPage';
import { StatsCard } from '@/components/widgets/StatsCard';

// Public Marketing Site
import { PublicLayout } from '@/public-site/layouts/PublicLayout';
import { LandingPage } from '@/public-site/pages/LandingPage';
import { PlatformPage } from '@/public-site/pages/PlatformPage';
import { SolutionsPage } from '@/public-site/pages/SolutionsPage';
import { IndustriesPage } from '@/public-site/pages/IndustriesPage';
import { PricingPage } from '@/public-site/pages/PricingPage';
import { ResourcesPage } from '@/public-site/pages/ResourcesPage';
import { ContactPage } from '@/public-site/pages/ContactPage';

// Protected Route Guard (In-memory token + HttpOnly session check)
const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { status, isAuthenticated } = useAuth();

  if (status === 'loading') {
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
          backgroundColor: 'var(--bg-primary)',
        }}
      >
        <div style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Loading session...</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

// Public Route Guard (Redirects to dashboard if already authenticated)
const PublicOnlyRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { status, isAuthenticated } = useAuth();

  if (status === 'loading') {
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
          backgroundColor: 'var(--bg-primary)',
        }}
      >
        <div style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Loading...</div>
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
};

// Dashboard Home Component
const DashboardHome: React.FC = () => {
  return (
    <div>
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 700 }}>TarunaERP Overview</h1>
        <p style={{ color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
          Welcome to the enterprise modular platform.
        </p>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: '1.5rem',
          marginBottom: '2rem',
        }}
      >
        <StatsCard title="Total Revenue" value="$128,430" change="12.5%" isPositive={true} icon="💰" />
        <StatsCard title="Active Modules" value="8" change="2" isPositive={true} icon="🧩" />
        <StatsCard title="Pending Invoices" value="14" change="3.2%" isPositive={false} icon="📄" />
        <StatsCard title="Active Users" value="1,240" change="8.4%" isPositive={true} icon="👥" />
      </div>
    </div>
  );
};

export const router = createBrowserRouter([
  // Public Marketing Website Routes
  {
    path: '/',
    element: <PublicLayout />,
    children: [
      {
        index: true,
        element: <LandingPage />,
      },
      {
        path: 'platform',
        element: <PlatformPage />,
      },
      {
        path: 'solutions',
        element: <SolutionsPage />,
      },
      {
        path: 'industries',
        element: <IndustriesPage />,
      },
      {
        path: 'pricing',
        element: <PricingPage />,
      },
      {
        path: 'resources',
        element: <ResourcesPage />,
      },
      {
        path: 'contact',
        element: <ContactPage />,
      },
    ],
  },

  // Authentication Routes
  {
    path: '/login',
    element: (
      <PublicOnlyRoute>
        <LoginPage />
      </PublicOnlyRoute>
    ),
  },
  {
    path: '/register',
    element: (
      <PublicOnlyRoute>
        <RegisterPage />
      </PublicOnlyRoute>
    ),
  },
  {
    path: '/onboarding/modules',
    element: <ModuleSelectionPage />,
  },
  ...onboardingRoutes,

  // Authenticated ERP Application Shell (Direct Routes)
  {
    element: (
      <ProtectedRoute>
        <MainLayout />
      </ProtectedRoute>
    ),
    children: [
      {
        path: 'dashboard',
        element: <DashboardHome />,
      },
      ...crmRoutes,
      ...salesRoutes,
      ...hrRoutes,
      ...purchaseRoutes,
      ...featureRoutes,
      {
        path: 'settings',
        element: <SettingsPage />,
      },
    ],
  },

  // Authenticated ERP Application Shell (/app/* Prefix Alias)
  {
    path: '/app',
    element: (
      <ProtectedRoute>
        <MainLayout />
      </ProtectedRoute>
    ),
    children: [
      {
        index: true,
        element: <Navigate to="/dashboard" replace />,
      },
      {
        path: 'dashboard',
        element: <DashboardHome />,
      },
      ...crmRoutes,
      ...salesRoutes,
      ...hrRoutes,
      ...purchaseRoutes,
      ...platformRoutes,
      ...featureRoutes,
      {
        path: 'settings',
        element: <SettingsPage />,
      },
    ],
  },

  // Fallback Catch-all
  {
    path: '*',
    element: <Navigate to="/" replace />,
  },
]);

export const AppRouter: React.FC = () => {
  return <RouterProvider router={router} />;
};
