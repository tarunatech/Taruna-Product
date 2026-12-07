import React, { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Search,
  ChevronRight,
  ChevronDown,
  User as UserIcon,
  PanelLeft,
  LogOut,
  Settings,
} from 'lucide-react';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import { setCurrentOrganizationId } from '@/app/api/apiClient';
import { NotificationBell } from '@/features/platform/components/notifications/NotificationBell';
import { useMeEntitlements } from '@/features/platform/hooks/useTenantSubscription';
import { resolveGlobalSearchTarget } from '@/features/dashboard/utils/tenantDashboardHelpers';
import { ROUTES } from '@/constants/routes';

interface HeaderProps {
  onToggleSidebar?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onToggleSidebar }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout, isPlatformOwner } = useAuth();
  const {
    roles,
    isOwner,
    isLoading: isPermissionsLoading,
    hasPermission,
  } = usePermissions();
  const { entitlements, isModuleAccessible } = useMeEntitlements({ enabled: !isPlatformOwner });

  const canViewNotifications =
    !isPlatformOwner &&
    !isPermissionsLoading &&
    (isOwner || hasPermission('platform.notification.view'));
  const canViewSettings =
    !isPlatformOwner &&
    !isPermissionsLoading &&
    (isOwner || hasPermission('platform.settings.view'));

  const [searchQuery, setSearchQuery] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const getBreadcrumbs = () => {
    const path = location.pathname;
    if (path === '/crm') return ['Enterprise Dashboard', 'CRM'];
    if (path.startsWith('/crm/leads/')) return ['Enterprise Dashboard', 'CRM', 'Leads', 'Details'];
    if (path.startsWith('/crm/leads')) return ['Enterprise Dashboard', 'CRM', 'Leads'];
    if (path.startsWith('/crm/opportunities')) return ['Enterprise Dashboard', 'CRM', 'Opportunities'];
    if (path.startsWith('/crm/contacts')) return ['Enterprise Dashboard', 'CRM', 'Contacts'];
    if (path.startsWith('/crm/activities')) return ['Enterprise Dashboard', 'CRM', 'Activities'];
    if (path.startsWith('/crm/followups')) return ['Enterprise Dashboard', 'CRM', 'Follow-ups'];
    if (path === '/sales' || path === '/app/sales') return ['Enterprise Dashboard', 'Sales'];
    if (path.includes('/sales/customers')) return ['Enterprise Dashboard', 'Sales', 'Customers'];
    if (path.includes('/sales/quotations')) return ['Enterprise Dashboard', 'Sales', 'Quotations'];
    if (path.includes('/sales/orders')) return ['Enterprise Dashboard', 'Sales', 'Sales Orders'];
    if (path.includes('/sales/invoices')) return ['Enterprise Dashboard', 'Sales', 'Invoices'];
    if (path.includes('/sales/payments')) return ['Enterprise Dashboard', 'Sales', 'Payments'];
    if (path === '/app/platform/admin' || path === '/app/platform/admin/organizations') {
      return ['Platform Administration', 'Organizations'];
    }
    if (path.startsWith('/app/platform/admin/organizations/')) {
      return ['Platform Administration', 'Organizations', 'Organization Details'];
    }
    if (path.startsWith('/app/platform/admin/plans')) {
      return ['Platform Administration', 'Subscription Plans'];
    }
    if (path.startsWith('/app/platform/admin/audit-logs')) {
      return ['Platform Administration', 'Global Audit Logs'];
    }
    if (path.startsWith('/app/platform/admin')) {
      return ['Platform Administration'];
    }
    if (path === '/app/platform') return ['Enterprise Dashboard', 'Platform'];
    if (path.includes('/onboarding')) return ['Onboarding'];
    if (path.includes('/platform/organizations')) return ['Enterprise Dashboard', 'Platform', 'Organizations'];
    if (path.includes('/platform/subscription')) return ['Enterprise Dashboard', 'Platform', 'Subscription & Billing'];
    if (path.includes('/platform/roles')) return ['Enterprise Dashboard', 'Platform', 'Roles'];
    if (path.includes('/platform/members')) return ['Enterprise Dashboard', 'Platform', 'Members'];
    if (path.includes('/platform/settings')) return ['Enterprise Dashboard', 'Platform', 'Settings'];
    if (path.includes('/platform/notifications')) return ['Enterprise Dashboard', 'Platform', 'Notifications'];
    if (path.includes('/platform/audit-logs')) return ['Enterprise Dashboard', 'Platform', 'Audit Logs'];
    if (path.includes('/platform/activities')) return ['Enterprise Dashboard', 'Platform', 'Activities'];
    if (path.includes('/platform/modules')) return ['Enterprise Dashboard', 'Platform', 'Modules'];
    if (path.startsWith('/settings')) return ['Enterprise Dashboard', 'Settings'];
    if (path.startsWith('/features')) return ['Enterprise Dashboard', 'Feature Module'];
    return ['Enterprise Dashboard', 'Overview'];
  };

  const breadcrumbs = getBreadcrumbs();

  const displayName =
    user?.firstName || user?.lastName
      ? `${user.firstName || ''} ${user.lastName || ''}`.trim()
      : user?.email || 'Workspace admin';
  const displayRole = isPlatformOwner
    ? location.pathname.startsWith('/app/platform/admin') || !roles?.length
      ? 'Platform Owner'
      : roles[0]
    : roles?.[0] || 'Workspace User';

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const target = resolveGlobalSearchTarget({
      query: searchQuery,
      isPlatformOwner,
      workspaceAccessible: Boolean(entitlements?.workspaceAccessible),
      isModuleAccessible,
      isPermissionsLoading,
      isOwner,
      hasPermission,
    });
    if (target) {
      navigate(target);
    }
  };

  const handleLogout = async () => {
    setProfileOpen(false);
    try {
      await logout();
    } finally {
      setCurrentOrganizationId(null);
      localStorage.removeItem('auth_token');
      localStorage.removeItem('auth_user');
      navigate('/login', { replace: true });
    }
  };

  return (
    <header
      style={{
        height: '58px',
        backgroundColor: 'var(--bg-secondary)',
        borderBottom: '1px solid var(--border-color)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 1.25rem',
        position: 'sticky',
        top: 0,
        zIndex: 40,
        gap: '0.75rem',
      }}
    >
      {/* Left: Sidebar Toggle & Breadcrumbs */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
        <button
          onClick={onToggleSidebar}
          style={{
            background: 'none',
            border: '1px solid transparent',
            color: 'var(--text-secondary)',
            padding: '0.35rem',
            borderRadius: '6px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
          aria-label="Toggle Sidebar"
          title="Toggle Sidebar"
        >
          <PanelLeft size={17} />
        </button>

        <nav aria-label="Breadcrumb" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', overflow: 'hidden' }}>
          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <React.Fragment key={crumb}>
                {idx > 0 && <ChevronRight size={13} color="var(--text-muted)" />}
                <span
                  style={{
                    color: isLast ? 'var(--text-primary)' : 'var(--text-muted)',
                    fontWeight: isLast ? 600 : 400,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {crumb}
                </span>
              </React.Fragment>
            );
          })}
        </nav>
      </div>

      {/* Right: Global Search, Notification Bell, User Profile */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', position: 'relative', minWidth: 0 }}>
        {/* Search Input */}
        <form
          onSubmit={handleSearchSubmit}
          style={{
            display: 'flex',
            alignItems: 'center',
            backgroundColor: 'var(--bg-primary)',
            border: '1px solid var(--border-color)',
            borderRadius: '8px',
            padding: '0.35rem 0.65rem',
            gap: '0.5rem',
            flex: '1 1 110px',
            maxWidth: '230px',
            minWidth: 0,
          }}
        >
          <Search size={14} color="var(--text-muted)" />
          <input
            ref={searchInputRef}
            type="text"
            placeholder="Search across workspace"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              border: 'none',
              background: 'transparent',
              outline: 'none',
              fontSize: '0.8rem',
              color: 'var(--text-primary)',
              width: '100%',
            }}
          />
          <kbd
            style={{
              fontSize: '0.68rem',
              color: 'var(--text-muted)',
              backgroundColor: 'var(--bg-secondary)',
              border: '1px solid var(--border-color)',
              borderRadius: '4px',
              padding: '0.1rem 0.35rem',
              fontFamily: 'inherit',
            }}
          >
            ⌘K
          </kbd>
        </form>

        {/* Notification Bell */}
        {canViewNotifications && <NotificationBell />}

        {/* Profile Dropdown */}
        <div style={{ position: 'relative' }}>
          <button
            onClick={() => {
              setProfileOpen((prev) => !prev);
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.55rem',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              padding: '0.2rem 0.35rem',
              borderRadius: '8px',
            }}
          >
            <div
              style={{
                width: '30px',
                height: '30px',
                borderRadius: '8px',
                backgroundColor: 'var(--primary-light)',
                color: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <UserIcon size={15} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', lineHeight: 1.2 }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                {displayName}
              </span>
              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'capitalize' }}>
                {displayRole}
              </span>
            </div>
            <ChevronDown size={14} color="var(--text-muted)" />
          </button>

          {profileOpen && (
            <div
              style={{
                position: 'absolute',
                right: 0,
                top: '44px',
                width: '190px',
                backgroundColor: 'var(--bg-secondary)',
                border: '1px solid var(--border-color)',
                borderRadius: '10px',
                boxShadow: '0 10px 25px rgba(0,0,0,0.08)',
                padding: '0.4rem',
                zIndex: 60,
                display: 'flex',
                flexDirection: 'column',
                gap: '0.2rem',
              }}
            >
              {canViewSettings && (
                <button
                  onClick={() => {
                    setProfileOpen(false);
                    navigate(ROUTES.SETTINGS);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    padding: '0.5rem 0.65rem',
                    background: 'none',
                    border: 'none',
                    borderRadius: '6px',
                    fontSize: '0.82rem',
                    color: 'var(--text-primary)',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <Settings size={14} color="var(--text-secondary)" />
                  <span>Settings</span>
                </button>
              )}
              <button
                onClick={handleLogout}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  padding: '0.5rem 0.65rem',
                  background: 'none',
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '0.82rem',
                  color: 'var(--danger)',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                <LogOut size={14} />
                <span>Logout</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
