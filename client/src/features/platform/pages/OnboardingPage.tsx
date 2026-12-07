import React, { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Building2, CheckCircle2, LogOut, Plus, ShieldCheck, Sparkles } from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { setCurrentOrganizationId, useOrganizationId } from '@/app/api/apiClient';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { reconcileUserOrganizationSelection } from '@/features/auth/utils/onboardingRouting';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { FeedbackAlert } from '@/components/ui/FeedbackAlert';
import { extractApiError } from '@/utils/apiError';
import { useOrganizations } from '../hooks/useOrganizations';
import { useDiscoverableOrganizations } from '../hooks/useTenantSubscription';
import { CreateOrganizationModal } from '../components/organizations/CreateOrganizationModal';

export const OnboardingPage: React.FC = () => {
  const navigate = useNavigate();
  const activeOrgId = useOrganizationId();
  const { user, isPlatformOwner, logout } = useAuth();
  const { createOrganization, isCreating } = useOrganizations();
  const discoverableQuery = useDiscoverableOrganizations();

  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const discoverableOrgs = discoverableQuery.data || [];
  const reconciled = discoverableQuery.isSuccess
    ? reconcileUserOrganizationSelection({
        discoverableOrgs,
        storedActiveOrgId: activeOrgId,
      })
    : null;

  // Keep local active_org_id clean if an invalid/stale org ID existed
  useEffect(() => {
    if (reconciled?.shouldClearStoredOrgId) {
      setCurrentOrganizationId(null);
    }
  }, [reconciled?.shouldClearStoredOrgId]);

  if (isPlatformOwner) {
    return <Navigate to={ROUTES.PLATFORM_ADMIN} replace />;
  }

  if (reconciled && reconciled.scenario !== 'NO_ORGANIZATIONS') {
    return <Navigate to={reconciled.nextPath} replace />;
  }

  const displayName =
    user?.firstName || user?.lastName
      ? `${user.firstName || ''} ${user.lastName || ''}`.trim()
      : user?.email || 'Welcome';

  const handleCreateOrganization = async (input: Parameters<typeof createOrganization>[0]) => {
    await createOrganization(input);
    await discoverableQuery.refetch();
    navigate(ROUTES.DASHBOARD, { replace: true });
  };

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      setCurrentOrganizationId(null);
      localStorage.removeItem('auth_token');
      localStorage.removeItem('auth_user');
      navigate(ROUTES.LOGIN, { replace: true });
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: 'var(--bg-primary)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Top Bar */}
      <header
        style={{
          height: '60px',
          backgroundColor: 'var(--bg-secondary)',
          borderBottom: '1px solid var(--border-color)',
          padding: '0 1.75rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <img
            src="/taruna_logo.png"
            alt="TarunaERP Logo"
            style={{ width: '30px', height: '30px', borderRadius: '8px', objectFit: 'contain' }}
          />
          <span style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)' }}>
            TarunaERP
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            Signed in as <strong>{displayName}</strong>
          </span>
          <Button type="button" size="sm" variant="secondary" onClick={handleLogout}>
            <LogOut size={14} /> Logout
          </Button>
        </div>
      </header>

      {/* Main Onboarding Content */}
      <main
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '2rem 1.25rem',
        }}
      >
        <div style={{ width: '100%', maxWidth: '680px', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {discoverableQuery.isError && (
            <FeedbackAlert
              variant="error"
              title="Unable to verify existing workspaces"
              message={extractApiError(discoverableQuery.error, 'Failed to check your organizations.').message}
            />
          )}

          <Card style={{ padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
              <div
                style={{
                  width: '46px',
                  height: '46px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--primary-light)',
                  color: 'var(--primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Building2 size={22} />
              </div>
              <div>
                <h1 style={{ fontSize: '1.55rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Welcome to TarunaERP
                </h1>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '0.2rem' }}>
                  Create your first workspace to launch your organization&apos;s ERP environment.
                </p>
              </div>
            </div>

            <div
              style={{
                padding: '1rem 1.1rem',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-md)',
                fontSize: '0.88rem',
                color: 'var(--text-secondary)',
                lineHeight: 1.55,
              }}
            >
              A <strong style={{ color: 'var(--text-primary)' }}>Workspace (Organization)</strong>{' '}
              isolates your company&apos;s CRM, Sales, Purchase, HR, roles, settings, and subscription
              from all other tenants. You do not belong to any workspace yet—create your first one below to
              get started.
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: '0.85rem',
              }}
            >
              <div
                style={{
                  padding: '0.95rem',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--radius-md)',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.65rem',
                }}
              >
                <ShieldCheck size={18} color="var(--primary)" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                    Organization Owner Role
                  </div>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.2rem', lineHeight: 1.45 }}>
                    As the creator, you automatically become the Organization Owner with full workspace
                    role, member, and settings control.
                  </p>
                </div>
              </div>

              <div
                style={{
                  padding: '0.95rem',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--radius-md)',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.65rem',
                }}
              >
                <Sparkles size={18} color="var(--primary)" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                    Automatic Trial & Entitlements
                  </div>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.2rem', lineHeight: 1.45 }}>
                    The configured FREE_TRIAL subscription and module entitlements are provisioned
                    automatically in a single transaction with your workspace.
                  </p>
                </div>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.75rem',
                paddingTop: '0.25rem',
              }}
            >
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                <CheckCircle2 size={14} color="var(--success)" />
                <span>Takes less than 30 seconds • Can manage multiple organizations later</span>
              </div>

              <Button
                type="button"
                size="lg"
                disabled={discoverableQuery.isLoading || isCreating}
                onClick={() => setIsCreateOpen(true)}
              >
                <Plus size={17} /> Create Your First Workspace
              </Button>
            </div>
          </Card>
        </div>
      </main>

      <CreateOrganizationModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSubmit={handleCreateOrganization}
        isLoading={isCreating}
      />
    </div>
  );
};
