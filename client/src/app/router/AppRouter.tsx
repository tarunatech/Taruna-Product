import React from 'react';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { MainLayout } from '@/components/layout/MainLayout';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { RegisterPage } from '@/features/auth/pages/RegisterPage';
import { featureRoutes } from '@/features/[feature-name]/routes';
import { StatsCard } from '@/components/widgets/StatsCard';

// Protected Route Guard
const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const token = localStorage.getItem('auth_token');
  if (!token) {
    return <Navigate to="/login" replace />;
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
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/register',
    element: <RegisterPage />,
  },
  {
    path: '/',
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
      ...featureRoutes,
      {
        path: 'settings',
        element: (
          <div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 700 }}>System Settings</h1>
            <p style={{ color: 'var(--text-secondary)', marginTop: '0.5rem' }}>Configure ERP preferences and role permissions.</p>
          </div>
        ),
      },
    ],
  },
  {
    path: '*',
    element: <Navigate to="/login" replace />,
  },
]);

export const AppRouter: React.FC = () => {
  return <RouterProvider router={router} />;
};
