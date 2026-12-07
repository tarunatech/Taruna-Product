import React from 'react';
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import { UnauthorizedPage } from './UnauthorizedPage';

export interface RequirePermissionProps {
  permission?: string;
  anyPermission?: string[];
  allPermissions?: string[];
  children: React.ReactNode;
  fallback?: React.ReactNode;
  loadingFallback?: React.ReactNode;
}

export const RequirePermission: React.FC<RequirePermissionProps> = ({
  permission,
  anyPermission,
  allPermissions,
  children,
  fallback = null,
  loadingFallback = null,
}) => {
  const { hasPermission, hasAnyPermission, hasAllPermissions, isLoading } = usePermissions();

  if (isLoading) {
    return <>{loadingFallback}</>;
  }

  let isAuthorized = true;

  if (permission && !hasPermission(permission)) {
    isAuthorized = false;
  }

  if (anyPermission && anyPermission.length > 0 && !hasAnyPermission(anyPermission)) {
    isAuthorized = false;
  }

  if (allPermissions && allPermissions.length > 0 && !hasAllPermissions(allPermissions)) {
    isAuthorized = false;
  }

  if (!isAuthorized) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
};

export const RoutePermissionGuard: React.FC<
  Omit<RequirePermissionProps, 'fallback' | 'loadingFallback'> & { message?: string }
> = ({ message, children, ...props }) => {
  return (
    <RequirePermission
      {...props}
      loadingFallback={
        <div style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
          Verifying workspace permissions...
        </div>
      }
      fallback={<UnauthorizedPage message={message} />}
    >
      {children}
    </RequirePermission>
  );
};
