import React, { useEffect } from 'react';
import { createBrowserRouter, Navigate, RouteObject, RouterProvider, useLocation } from 'react-router-dom';
import { MainLayout } from '@/components/layout/MainLayout';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { RegisterPage } from '@/features/auth/pages/RegisterPage';
import { ModuleSelectionPage } from '@/features/auth/pages/ModuleSelectionPage';
import { onboardingRoutes } from '@/features/onboarding/routes';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { reconcileUserOrganizationSelection } from '@/features/auth/utils/onboardingRouting';
import { featureRoutes } from '@/features/[feature-name]/routes';
import { crmRoutes } from '@/features/crm/routes';
import { salesRoutes } from '@/features/sales/routes';
import { hrRoutes } from '@/features/hr/routes';
import { purchaseRoutes } from '@/features/purchase/routes';
import { platformRoutes } from '@/features/platform/routes';
import { OnboardingPage } from '@/features/platform/pages/OnboardingPage';
import { useDiscoverableOrganizations } from '@/features/platform/hooks/useTenantSubscription';
import { TenantDashboardPage } from '@/features/dashboard';
import { SettingsPage } from '@/features/platform/modules/settings/pages/SettingsPage';
import { RoutePermissionGuard } from '@/components/common/RequirePermission';
import { RequireModule } from '@/components/common/RequireModule';
import { FeedbackAlert } from '@/components/ui/FeedbackAlert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { extractApiError } from '@/utils/apiError';
import { ROUTES } from '@/constants/routes';
import { setCurrentOrganizationId, useOrganizationId } from '@/app/api/apiClient';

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
  const location = useLocation();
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
    return <Navigate to={ROUTES.LOGIN} replace state={{ from: location }} />;
  }

  return <>{children}</>;
};

// Public Route Guard (Redirects authenticated users by global role)
const PublicOnlyRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { status, isAuthenticated, isPlatformOwner } = useAuth();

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
    return (
      <Navigate
        to={isPlatformOwner ? ROUTES.PLATFORM_ADMIN : ROUTES.DASHBOARD}
        replace
      />
    );
  }

  return <>{children}</>;
};

export function shouldRedirectPlatformOwnerFromOnboarding(
  isAuthenticated: boolean,
  isPlatformOwner: boolean
): boolean {
  return Boolean(isAuthenticated && isPlatformOwner);
}

const NonPlatformOwnerRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { status, isAuthenticated, isPlatformOwner } = useAuth();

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

  if (shouldRedirectPlatformOwnerFromOnboarding(isAuthenticated, isPlatformOwner)) {
    return <Navigate to={ROUTES.PLATFORM_ADMIN} replace />;
  }

  return <>{children}</>;
};

const withModuleGuard = (
  routes: RouteObject[],
  productKey: 'ERP' | 'E-COMMERCE' | 'WEBSITE',
  moduleKey: string
): RouteObject[] =>
  routes.map((route) => ({
    ...route,
    element: (
      <RequireModule productKey={productKey} moduleKey={moduleKey}>
        {route.element}
      </RequireModule>
    ),
  }));

// Role- & Workspace-Aware Landing Guard for `/dashboard`
const WorkspaceDashboardEntry: React.FC = () => {
  const { isPlatformOwner } = useAuth();
  const activeOrgId = useOrganizationId();
  const discoverableQuery = useDiscoverableOrganizations();

  const reconciled =
    !isPlatformOwner && discoverableQuery.isSuccess
      ? reconcileUserOrganizationSelection({
          discoverableOrgs: discoverableQuery.data || [],
          storedActiveOrgId: activeOrgId,
        })
      : null;

  useEffect(() => {
    if (!reconciled) return;
    if (reconciled.autoSelectOrgId && activeOrgId !== reconciled.autoSelectOrgId) {
      setCurrentOrganizationId(reconciled.autoSelectOrgId);
    } else if (reconciled.shouldClearStoredOrgId && activeOrgId !== null) {
      setCurrentOrganizationId(null);
    }
  }, [reconciled, activeOrgId]);

  if (isPlatformOwner) {
    return <Navigate to={ROUTES.PLATFORM_ADMIN} replace />;
  }

  if (discoverableQuery.isLoading || discoverableQuery.isFetching) {
    return (
      <div style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
        Checking workspace access...
      </div>
    );
  }

  if (discoverableQuery.isError) {
    return (
      <Card style={{ padding: '1.5rem', maxWidth: '560px', margin: '2rem auto', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        <FeedbackAlert
          variant="error"
          title="Unable to verify workspace organizations"
          message={extractApiError(
            discoverableQuery.error,
            'Failed to load your organization memberships.'
          ).message}
        />
        <div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => void discoverableQuery.refetch()}
          >
            Retry
          </Button>
        </div>
      </Card>
    );
  }

  if (reconciled) {
    if (reconciled.scenario === 'NO_ORGANIZATIONS') {
      return <Navigate to={ROUTES.ONBOARDING} replace />;
    }
    if (reconciled.scenario === 'SUSPENDED_OWNER_ONLY') {
      return <Navigate to={ROUTES.PLATFORM_SUBSCRIPTION} replace />;
    }
    if (reconciled.scenario === 'MULTI_ACTIVE_ORG_NEEDS_SELECTION') {
      return <Navigate to={ROUTES.PLATFORM_ORGANIZATIONS} replace />;
    }
    if (reconciled.autoSelectOrgId && activeOrgId !== reconciled.autoSelectOrgId) {
      return (
        <div style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
          Activating workspace...
        </div>
      );
    }
  }

  return <TenantDashboardPage />;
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
    element: (
      <NonPlatformOwnerRoute>
        <ModuleSelectionPage />
      </NonPlatformOwnerRoute>
    ),
  },
  ...onboardingRoutes.map((route) => ({
    ...route,
    element: <NonPlatformOwnerRoute>{route.element}</NonPlatformOwnerRoute>,
  })),

  // First-Time Organization Onboarding Route (Protected, Outside Workspace Shell)
  {
    path: '/app/onboarding',
    element: (
      <ProtectedRoute>
        <NonPlatformOwnerRoute>
          <OnboardingPage />
        </NonPlatformOwnerRoute>
      </ProtectedRoute>
    ),
  },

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
        element: <WorkspaceDashboardEntry />,
      },
      ...withModuleGuard(crmRoutes, 'ERP', 'crm'),
      ...withModuleGuard(salesRoutes, 'ERP', 'sales'),
      ...withModuleGuard(hrRoutes, 'ERP', 'hr'),
      ...withModuleGuard(purchaseRoutes, 'ERP', 'purchase'),
      ...featureRoutes,
      {
        path: 'settings',
        element: (
          <RoutePermissionGuard permission="platform.settings.view">
            <SettingsPage />
          </RoutePermissionGuard>
        ),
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
        element: <WorkspaceDashboardEntry />,
      },
      ...withModuleGuard(crmRoutes, 'ERP', 'crm'),
      ...withModuleGuard(salesRoutes, 'ERP', 'sales'),
      ...withModuleGuard(hrRoutes, 'ERP', 'hr'),
      ...withModuleGuard(purchaseRoutes, 'ERP', 'purchase'),
      ...platformRoutes,
      ...featureRoutes,
      {
        path: 'settings',
        element: (
          <RoutePermissionGuard permission="platform.settings.view">
            <SettingsPage />
          </RoutePermissionGuard>
        ),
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
