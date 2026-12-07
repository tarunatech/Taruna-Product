import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  PanelLeft,
  ChevronRight,
  ChevronDown,
  User as UserIcon,
  ArrowUpRight,
  SlidersHorizontal,
  CheckCircle2,
  Layers,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { StatsCard } from '@/components/widgets/StatsCard';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useOrganizations } from '@/features/platform/hooks/useOrganizations';
import { useMeEntitlements } from '@/features/platform/hooks/useTenantSubscription';
import {
  CORE_PLATFORM_MODULE_IDS,
  ERP_MODULE_CATALOG,
  fromBackendEntitlementPairs,
  getCatalogItemById,
} from '../catalog/erpModules';
import type { OnboardingModuleId } from '../types/onboarding.types';
import { getOnboardingState } from '../utils/onboardingStorage';
import { WorkspaceSidebar } from '../components/WorkspaceSidebar';

export const CustomerWorkspacePage: React.FC = () => {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { currentOrg } = useOrganizations();
  const { modules: backendModules } = useMeEntitlements();
  const onboarding = getOnboardingState(user?.id);

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [profileOpen, setProfileOpen] = useState(false);
  const [activeModuleId, setActiveModuleId] = useState<OnboardingModuleId | 'overview'>('overview');

  const selectedModules: OnboardingModuleId[] =
    isAuthenticated && backendModules.length > 0
      ? [
          ...fromBackendEntitlementPairs(backendModules),
          ...CORE_PLATFORM_MODULE_IDS,
        ]
      : onboarding.selectedModules;
  const selectedItems = ERP_MODULE_CATALOG.filter((m) => selectedModules.includes(m.id));
  const activeItem = activeModuleId === 'overview' ? null : getCatalogItemById(activeModuleId);

  const companyName = currentOrg?.name || onboarding.businessInfo?.companyName || 'Demo Enterprise';
  const fullName = onboarding.businessInfo
    ? `${onboarding.businessInfo.firstName} ${onboarding.businessInfo.lastName}`
    : user
      ? `${user.firstName} ${user.lastName}`
      : 'Workspace Owner';
  const email = onboarding.businessInfo?.businessEmail || user?.email || 'owner@company.com';

  const handleOpenModuleRoute = (route: string, id?: OnboardingModuleId) => {
    if (id === 'website') {
      navigate(ROUTES.HOME);
      return;
    }
    if (id === 'ecommerce') {
      setActiveModuleId('ecommerce');
      return;
    }
    if (isAuthenticated) {
      navigate(route);
    } else {
      navigate(ROUTES.LOGIN);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', backgroundColor: 'var(--bg-primary)' }}>
      <WorkspaceSidebar
        isOpen={sidebarOpen}
        companyName={companyName}
        selectedModules={selectedModules}
        activeModuleId={activeModuleId}
        onSelectModule={setActiveModuleId}
      />

      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          minWidth: 0,
          height: '100vh',
          overflow: 'hidden',
        }}
      >
        {/* Top Header */}
        <header
          style={{
            height: '62px',
            backgroundColor: 'var(--bg-secondary)',
            borderBottom: '1px solid var(--border-color)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 1.5rem',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <button
              type="button"
              onClick={() => setSidebarOpen((p) => !p)}
              style={{
                background: 'none',
                border: '1px solid var(--border-color)',
                borderRadius: '8px',
                padding: '0.4rem',
                color: 'var(--text-secondary)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
              }}
              aria-label="Toggle Sidebar"
            >
              <PanelLeft size={18} />
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.88rem' }}>
              <span style={{ color: 'var(--text-muted)' }}>{companyName}</span>
              <ChevronRight size={14} color="var(--text-muted)" />
              <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                {activeItem ? activeItem.name : 'Workspace Home'}
              </span>
            </div>
          </div>

          {/* Profile Menu */}
          <div style={{ position: 'relative' }}>
            <button
              type="button"
              onClick={() => setProfileOpen((p) => !p)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.55rem',
                padding: '0.4rem 0.7rem',
                borderRadius: '8px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-card)',
                color: 'var(--text-primary)',
                cursor: 'pointer',
                fontSize: '0.85rem',
              }}
            >
              <UserIcon size={15} />
              <span style={{ fontWeight: 500 }}>{fullName}</span>
              <ChevronDown size={14} />
            </button>

            {profileOpen && (
              <div
                style={{
                  position: 'absolute',
                  right: 0,
                  top: 'calc(100% + 6px)',
                  width: '240px',
                  backgroundColor: 'var(--bg-secondary)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '10px',
                  padding: '0.75rem',
                  boxShadow: '0 12px 28px rgba(0,0,0,0.22)',
                  zIndex: 50,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.5rem',
                }}
              >
                <div style={{ paddingBottom: '0.5rem', borderBottom: '1px solid var(--border-color)' }}>
                  <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{fullName}</div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{email}</div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setProfileOpen(false);
                    navigate(ROUTES.ONBOARDING_APPS);
                  }}
                >
                  <SlidersHorizontal size={14} /> Change Selected Apps
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setProfileOpen(false);
                    navigate(isAuthenticated ? ROUTES.DASHBOARD : ROUTES.LOGIN);
                  }}
                >
                  {isAuthenticated ? 'Open Full Live ERP' : 'Sign In for Live Data'}
                </Button>
              </div>
            )}
          </div>
        </header>

        {/* Main Content */}
        <main
          style={{
            flex: 1,
            padding: '1.75rem 2rem',
            overflowY: 'auto',
            backgroundColor: 'var(--bg-primary)',
          }}
        >
          {!activeItem ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '1rem',
                }}
              >
                <div>
                  <h1 style={{ fontSize: '1.75rem', fontWeight: 700 }}>
                    Welcome to {companyName}
                  </h1>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginTop: '0.2rem' }}>
                    Your personalized ERP workspace with {selectedItems.length} active applications.
                  </p>
                </div>
                <Button variant="secondary" onClick={() => navigate(ROUTES.ONBOARDING_APPS)}>
                  <SlidersHorizontal size={15} /> Configure Modules
                </Button>
              </div>

              {/* Summary Cards */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: '1.25rem',
                }}
              >
                <StatsCard
                  title="Enabled Applications"
                  value={String(selectedItems.length)}
                  icon={<Layers size={20} />}
                />
                <StatsCard
                  title="Workspace Status"
                  value="Active"
                  icon={<CheckCircle2 size={20} />}
                />
                <StatsCard
                  title="Company Size"
                  value={onboarding.businessInfo?.companySize || 'Configured'}
                  icon={<UserIcon size={20} />}
                />
              </div>

              {/* Enabled Apps Grid */}
              <div>
                <h2 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '1rem' }}>
                  Your Selected Applications
                </h2>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))',
                    gap: '1.1rem',
                  }}
                >
                  {selectedItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Card
                        key={item.id}
                        style={{
                          padding: '1.25rem',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.85rem',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <div
                            style={{
                              width: '40px',
                              height: '40px',
                              borderRadius: '10px',
                              backgroundColor: 'rgba(37, 99, 235, 0.12)',
                              color: item.accentColor,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <Icon size={20} />
                          </div>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: '1rem' }}>
                              {item.name}
                              {item.availabilityStatus === 'preview' && (
                                <span
                                  style={{
                                    marginLeft: '0.45rem',
                                    fontSize: '0.68rem',
                                    fontWeight: 600,
                                    padding: '0.12rem 0.4rem',
                                    borderRadius: '9999px',
                                    backgroundColor: '#fef3c7',
                                    color: '#92400e',
                                  }}
                                >
                                  {item.availabilityLabel || 'Preview'}
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                              {item.category}
                            </div>
                          </div>
                        </div>

                        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                          {item.description}
                        </p>

                        <div style={{ display: 'flex', gap: '0.5rem', marginTop: 'auto' }}>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => setActiveModuleId(item.id)}
                          >
                            Explore Module
                          </Button>
                          {item.availabilityStatus === 'live' || item.id === 'website' ? (
                            <Button
                              size="sm"
                              onClick={() => handleOpenModuleRoute(item.route, item.id)}
                            >
                              Open <ArrowUpRight size={14} />
                            </Button>
                          ) : null}
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '1rem',
                }}
              >
                <div>
                  <h1 style={{ fontSize: '1.65rem', fontWeight: 700 }}>{activeItem.name}</h1>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
                    {activeItem.description}
                  </p>
                </div>
                {activeItem.availabilityStatus === 'live' || activeItem.id === 'website' ? (
                  <Button onClick={() => handleOpenModuleRoute(activeItem.route, activeItem.id)}>
                    {activeItem.id === 'website'
                      ? 'Open Public Website'
                      : isAuthenticated
                      ? `Open ${activeItem.name}`
                      : `Sign In to Launch ${activeItem.name}`}
                    <ArrowUpRight size={16} />
                  </Button>
                ) : (
                  <span
                    style={{
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      padding: '0.45rem 0.85rem',
                      borderRadius: '8px',
                      backgroundColor: '#fef3c7',
                      color: '#92400e',
                      border: '1px solid #fde68a',
                    }}
                  >
                    {activeItem.availabilityLabel || 'Preview / Coming Soon'}
                  </span>
                )}
              </div>

              <Card style={{ padding: '1.5rem' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem' }}>
                  Included {activeItem.name} Capabilities
                </h3>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
                    gap: '0.85rem',
                  }}
                >
                  {activeItem.submodules.map((sub) => (
                    <div
                      key={sub}
                      style={{
                        padding: '0.9rem 1rem',
                        borderRadius: '10px',
                        border: '1px solid var(--border-color)',
                        backgroundColor: 'var(--bg-card)',
                        fontWeight: 500,
                        fontSize: '0.9rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                      }}
                    >
                      <CheckCircle2 size={16} color="#2563eb" />
                      <span>{sub}</span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
