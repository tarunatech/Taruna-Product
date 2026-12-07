import React from 'react';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { PlatformRole } from '@/features/auth/types/authTypes';
import { evaluatePlatformRoleAccess } from '@/features/auth/hooks/platformRoleAccess';
import { UnauthorizedPage } from './UnauthorizedPage';

export interface RequirePlatformRoleProps {
  allowedRoles?: PlatformRole[];
  children: React.ReactNode;
  fallback?: React.ReactNode;
  loadingFallback?: React.ReactNode;
}

export const RequirePlatformRole: React.FC<RequirePlatformRoleProps> = ({
  allowedRoles = ['PLATFORM_OWNER'],
  children,
  fallback = null,
  loadingFallback = null,
}) => {
  const { status, isAuthenticated, platformRole } = useAuth();

  const decision = evaluatePlatformRoleAccess({
    status,
    isAuthenticated,
    platformRole,
    allowedRoles,
  });

  if (decision === 'loading') {
    return <>{loadingFallback}</>;
  }

  if (decision === 'denied') {
    return <>{fallback}</>;
  }

  return <>{children}</>;
};

export const PlatformOwnerRouteGuard: React.FC<{
  children: React.ReactNode;
  message?: string;
}> = ({ children, message }) => {
  return (
    <RequirePlatformRole
      allowedRoles={['PLATFORM_OWNER']}
      loadingFallback={
        <div style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
          Verifying global platform authorization...
        </div>
      }
      fallback={
        <UnauthorizedPage
          title="Platform Owner Access Required"
          message={
            message ||
            'This area is restricted to global SaaS Platform Owners. Tenant Owner or Admin roles do not grant global platform access.'
          }
        />
      }
    >
      {children}
    </RequirePlatformRole>
  );
};
