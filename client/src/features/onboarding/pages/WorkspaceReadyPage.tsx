import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2, ArrowRight, Loader2 } from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useOrganizations } from '@/features/platform/hooks/useOrganizations';
import { useMeEntitlements } from '@/features/platform/hooks/useTenantSubscription';
import {
  CORE_PLATFORM_MODULE_IDS,
  fromBackendEntitlementPairs,
  getCatalogItemById,
} from '../catalog/erpModules';
import type { OnboardingModuleId } from '../types/onboarding.types';
import { getOnboardingState } from '../utils/onboardingStorage';
import { OnboardingHeader } from '../components/OnboardingHeader';

export const WorkspaceReadyPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated } = useAuth();
  const { currentOrg } = useOrganizations();
  const { modules: backendModules, isInitialLoading: isResolvingEntitlements } = useMeEntitlements();
  const onboarding = getOnboardingState(user?.id);
  const routeState = (location.state as {
    createdOrgName?: string;
    corePlatformIds?: OnboardingModuleId[];
  } | null) || null;
  const [minDelayDone, setMinDelayDone] = useState(false);

  const corePlatformIds =
    routeState?.corePlatformIds ??
    onboarding.selectedModules.filter((id) => CORE_PLATFORM_MODULE_IDS.includes(id));

  const backendSelectedIds =
    isAuthenticated && backendModules.length > 0
      ? [...fromBackendEntitlementPairs(backendModules), ...corePlatformIds]
      : onboarding.selectedModules;

  const selectedItems = backendSelectedIds
    .map(getCatalogItemById)
    .filter((item): item is NonNullable<typeof item> => !!item);

  const isPreparing = !minDelayDone || (isAuthenticated && isResolvingEntitlements);

  useEffect(() => {
    const timer = setTimeout(() => setMinDelayDone(true), 700);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f8fafc', color: '#0f172a' }}>
      <OnboardingHeader currentStep={3} />

      <div
        style={{
          maxWidth: '680px',
          margin: '3.5rem auto',
          padding: '0 1.5rem',
        }}
      >
        <div
          style={{
            backgroundColor: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: '18px',
            padding: '2.5rem 2rem',
            textAlign: 'center',
            boxShadow: '0 12px 32px rgba(15, 23, 42, 0.06)',
          }}
        >
          <div
            style={{
              width: '64px',
              height: '64px',
              borderRadius: '9999px',
              margin: '0 auto 1.25rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: isPreparing ? '#eff6ff' : '#f0fdf4',
              color: isPreparing ? '#2563eb' : '#16a34a',
            }}
          >
            {isPreparing ? (
              <Loader2 size={30} className="animate-spin" />
            ) : (
              <CheckCircle2 size={34} />
            )}
          </div>

          <h1 style={{ fontSize: '1.85rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.5rem' }}>
            {isPreparing ? 'Preparing Your ERP Workspace...' : 'Your ERP Workspace is Ready!'}
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.98rem', marginBottom: '2rem' }}>
            {isPreparing
              ? 'Your selected applications are being prepared.'
              : `${currentOrg?.name || routeState?.createdOrgName || onboarding.businessInfo?.companyName || 'Your company'} workspace has been configured with ${selectedItems.length} applications.`}
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: '0.75rem',
              textAlign: 'left',
              marginBottom: '2rem',
            }}
          >
            {selectedItems.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.65rem',
                    padding: '0.7rem 0.85rem',
                    borderRadius: '10px',
                    backgroundColor: '#f8fafc',
                    border: '1px solid #e2e8f0',
                  }}
                >
                  <Icon size={18} color={item.accentColor} />
                  <span style={{ fontWeight: 600, fontSize: '0.88rem', color: '#0f172a' }}>
                    {item.name}
                  </span>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            disabled={isPreparing}
            onClick={() => navigate(isAuthenticated ? ROUTES.DASHBOARD : ROUTES.WORKSPACE)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.55rem',
              padding: '0.85rem 2rem',
              borderRadius: '10px',
              border: 'none',
              backgroundColor: isPreparing ? '#cbd5e1' : '#2563eb',
              color: '#ffffff',
              fontSize: '1rem',
              fontWeight: 600,
              cursor: isPreparing ? 'not-allowed' : 'pointer',
              boxShadow: isPreparing ? 'none' : '0 8px 20px -4px rgba(37, 99, 235, 0.45)',
            }}
          >
            <span>Enter My ERP</span>
            <ArrowRight size={18} />
          </button>
        </div>
      </div>
    </div>
  );
};
