import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Building2 } from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { FeedbackAlert } from '@/components/ui/FeedbackAlert';
import { extractApiError } from '@/utils/apiError';
import { useOrganizations } from '../../../hooks/useOrganizations';
import { OrganizationCard } from '../../../components/organizations/OrganizationCard';
import { CreateOrganizationModal } from '../../../components/organizations/CreateOrganizationModal';

export const OrganizationsPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    organizations,
    isLoadingList,
    isErrorList,
    errorList,
    currentOrg,
    activeOrgId,
    switchOrganization,
    createOrganization,
    isCreating,
  } = useOrganizations();

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);

  const needsWorkspaceSelection =
    organizations.length > 1 && (!activeOrgId || !organizations.some((o) => o.id === activeOrgId));

  const handleSelectOrganization = async (nextOrgId: string) => {
    setSwitchError(null);
    const hadValidActiveOrg = Boolean(
      activeOrgId && organizations.some((org) => org.id === activeOrgId)
    );
    try {
      await switchOrganization(nextOrgId);
      if (!hadValidActiveOrg) {
        navigate(ROUTES.DASHBOARD, { replace: true });
      }
    } catch (err) {
      setSwitchError(extractApiError(err, 'Failed to switch organization workspace.').message);
    }
  };

  const handleCreateOrganization = async (input: Parameters<typeof createOrganization>[0]) => {
    const hadValidActiveOrg = Boolean(
      activeOrgId && organizations.some((org) => org.id === activeOrgId)
    );
    await createOrganization(input);
    if (!hadValidActiveOrg) {
      navigate(ROUTES.DASHBOARD, { replace: true });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            Organizations & Workspaces
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginTop: '0.2rem' }}>
            Switch between tenant workspaces or create a new organization.
          </p>
        </div>

        <Button onClick={() => setIsCreateOpen(true)}>
          <Plus size={16} /> Create Organization
        </Button>
      </div>

      {needsWorkspaceSelection && (
        <FeedbackAlert
          variant="info"
          title="Select a Workspace to Continue"
          message="You belong to multiple organizations. Choose one workspace below to load its modules and permissions."
        />
      )}

      {switchError && (
        <FeedbackAlert
          variant="error"
          message={switchError}
          onDismiss={() => setSwitchError(null)}
        />
      )}

      {/* Current Active Organization Summary */}
      {currentOrg && (
        <Card style={{ padding: '1.1rem 1.25rem', backgroundColor: 'var(--bg-card)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <Building2 size={20} color="var(--primary)" />
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>
                  Active Workspace
                </div>
                <div style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  {currentOrg.name}
                </div>
              </div>
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              Slug: <strong>{currentOrg.slug}</strong> • Currency: <strong>{currentOrg.currency}</strong> • Timezone: <strong>{currentOrg.timezone}</strong>
            </div>
          </div>
        </Card>
      )}

      {isLoadingList ? (
        <div style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
          Loading organizations...
        </div>
      ) : isErrorList ? (
        <Card style={{ padding: '2rem', textAlign: 'center', color: 'var(--danger)' }}>
          Failed to load organizations: {(errorList as any)?.response?.data?.message || (errorList as Error)?.message}
        </Card>
      ) : organizations.length === 0 ? (
        <Card style={{ padding: '2.5rem', textAlign: 'center' }}>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 600, marginBottom: '0.4rem' }}>
            No Active Workspace Found
          </h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: '1rem' }}>
            Create your first organization to become its Owner and unlock your workspace trial.
          </p>
          <Button onClick={() => setIsCreateOpen(true)}>
            <Plus size={15} /> Create Organization
          </Button>
        </Card>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
            gap: '1.1rem',
          }}
        >
          {organizations.map((org) => (
            <OrganizationCard
              key={org.id}
              organization={org}
              isActive={org.id === activeOrgId}
              onSelect={handleSelectOrganization}
            />
          ))}
        </div>
      )}

      <CreateOrganizationModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSubmit={handleCreateOrganization}
        isLoading={isCreating}
      />
    </div>
  );
};
