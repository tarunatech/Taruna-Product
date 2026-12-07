import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Globe,
  ShoppingBag,
  Layers,
  Users,
  TrendingUp,
  Package,
  Truck,
  UserCheck,
  Check,
  ArrowRight,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ROUTES } from '@/constants/routes';
import { useAuth } from '../hooks/useAuth';
import { saveSelectedModules } from '@/features/onboarding/utils/onboardingStorage';
import type { OnboardingModuleId } from '@/features/onboarding/types/onboarding.types';

export type TopLevelRequirement = 'website' | 'ecommerce' | 'erp';
export type ErpModuleKey = 'crm' | 'sales' | 'purchase' | 'hr' | 'inventory';

interface RequirementOption {
  id: TopLevelRequirement;
  title: string;
  description: string;
  icon: LucideIcon;
}

interface ErpModuleOption {
  id: ErpModuleKey;
  title: string;
  description: string;
  icon: LucideIcon;
}

const TOP_LEVEL_OPTIONS: RequirementOption[] = [
  {
    id: 'website',
    title: 'Website',
    description: 'Company website, landing pages, CMS, and SEO-ready public presence.',
    icon: Globe,
  },
  {
    id: 'ecommerce',
    title: 'E-Commerce',
    description: 'Online storefront, product catalog, shopping cart, and online checkout.',
    icon: ShoppingBag,
  },
  {
    id: 'erp',
    title: 'ERP Suite',
    description: 'Modular back-office operations for CRM, Sales, Purchase, HR, and more.',
    icon: Layers,
  },
];

const ERP_MODULE_OPTIONS: ErpModuleOption[] = [
  {
    id: 'crm',
    title: 'CRM',
    description: 'Leads, opportunities, contacts, activities & follow-ups.',
    icon: Users,
  },
  {
    id: 'sales',
    title: 'Sales',
    description: 'Customers, quotations, sales orders, invoices & payments.',
    icon: TrendingUp,
  },
  {
    id: 'purchase',
    title: 'Purchase',
    description: 'Suppliers, purchase requests, orders, receipts & bills.',
    icon: Truck,
  },
  {
    id: 'hr',
    title: 'Human Resources',
    description: 'Employees, departments, attendance, leave & expenses.',
    icon: UserCheck,
  },
  {
    id: 'inventory',
    title: 'Inventory (Preview)',
    description: 'Warehouses, stock levels, transfers & adjustments (UI coming soon).',
    icon: Package,
  },
];

export const MODULE_SELECTION_STORAGE_KEY = 'taruna_selected_modules';

export const ModuleSelectionPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated } = useAuth();
  const state = (location.state as { name?: string; email?: string } | null) || null;

  const [selectedSuites, setSelectedSuites] = useState<TopLevelRequirement[]>(['erp']);
  const [selectedErpModules, setSelectedErpModules] = useState<ErpModuleKey[]>(() => {
    try {
      const raw = localStorage.getItem(MODULE_SELECTION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { erpModules?: unknown };
        if (Array.isArray(parsed.erpModules)) {
          const supported = parsed.erpModules.filter((item): item is ErpModuleKey =>
            ['crm', 'sales', 'purchase', 'hr', 'inventory'].includes(String(item))
          );
          if (supported.length > 0) return supported;
        }
      }
    } catch {
      // ignore invalid legacy storage
    }
    return ['crm', 'sales', 'purchase', 'hr'];
  });
  const [error, setError] = useState('');

  const toggleSuite = (id: TopLevelRequirement) => {
    setError('');
    setSelectedSuites((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleErpModule = (id: ErpModuleKey) => {
    setError('');
    setSelectedErpModules((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllErp = () => {
    setError('');
    if (selectedErpModules.length === ERP_MODULE_OPTIONS.length) {
      setSelectedErpModules([]);
    } else {
      setSelectedErpModules(ERP_MODULE_OPTIONS.map((m) => m.id));
    }
  };

  const handleContinue = () => {
    if (selectedSuites.length === 0) {
      setError('Please select at least one requirement (Website, E-Commerce, or ERP Suite).');
      return;
    }

    if (selectedSuites.includes('erp') && selectedErpModules.length === 0) {
      setError('Please select at least one ERP module, or uncheck ERP Suite.');
      return;
    }

    const selection = {
      suites: selectedSuites,
      erpModules: selectedSuites.includes('erp') ? selectedErpModules : [],
      updatedAt: new Date().toISOString(),
    };

    localStorage.setItem(MODULE_SELECTION_STORAGE_KEY, JSON.stringify(selection));

    const onboardingIds: OnboardingModuleId[] = [];
    if (selectedSuites.includes('website')) onboardingIds.push('website');
    if (selectedSuites.includes('ecommerce')) onboardingIds.push('ecommerce');
    if (selectedSuites.includes('erp')) {
      for (const m of selectedErpModules) {
        onboardingIds.push(m);
      }
    }
    if (onboardingIds.length > 0) {
      saveSelectedModules(onboardingIds, user?.id);
    }

    if (isAuthenticated) {
      navigate(ROUTES.ONBOARDING, { replace: true });
    } else {
      navigate(ROUTES.ONBOARDING_GET_STARTED, { replace: true });
    }
  };

  const handleSkip = () => {
    if (isAuthenticated) {
      navigate(ROUTES.DASHBOARD, { replace: true });
    } else {
      navigate(ROUTES.LOGIN, { replace: true });
    }
  };

  const hasErp = selectedSuites.includes('erp');

  return (
    <div
      style={{
        position: 'relative',
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#14111D',
        padding: '2rem 1.25rem',
        overflow: 'auto',
      }}
    >
      {/* Background Video */}
      <video
        autoPlay
        loop
        muted
        playsInline
        style={{
          position: 'fixed',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          zIndex: 0,
          pointerEvents: 'none',
        }}
      >
        <source src="/Abstract_background_for_software…_f178eee9.mp4" type="video/mp4" />
      </video>

      {/* Readability Overlay */}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(16, 13, 24, 0.58)',
          zIndex: 1,
          pointerEvents: 'none',
        }}
      />

      <div style={{ position: 'relative', zIndex: 2, width: '100%', maxWidth: '880px' }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
          <img
            src="/taruna_logo.png"
            alt="TarunaERP Logo"
            style={{
              width: '64px',
              height: '64px',
              borderRadius: '10px',
              objectFit: 'contain',
              marginBottom: '0.5rem',
            }}
          />
          <h1 style={{ fontSize: '1.85rem', fontWeight: 700, color: '#FFFFFF' }}>
            Tailor Your Workspace{state?.name ? `, ${state.name.split(' ')[0]}` : ''}
          </h1>
          <p style={{ color: '#D1CDE0', marginTop: '0.4rem', fontSize: '0.95rem' }}>
            Select the solutions and ERP modules your business needs to get started.
          </p>
        </div>

        {/* Main Card */}
        <div
          style={{
            backgroundColor: 'rgba(26, 22, 38, 0.78)',
            backdropFilter: 'blur(18px)',
            WebkitBackdropFilter: 'blur(18px)',
            border: '1px solid rgba(196, 181, 253, 0.18)',
            borderRadius: '18px',
            padding: '1.85rem',
            boxShadow: '0 24px 48px rgba(0, 0, 0, 0.45)',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.5rem',
          }}
        >
          {error && (
            <div
              style={{
                padding: '0.75rem 1rem',
                backgroundColor: 'rgba(220, 38, 38, 0.18)',
                border: '1px solid rgba(248, 113, 113, 0.4)',
                color: '#FCA5A5',
                borderRadius: '10px',
                fontSize: '0.88rem',
              }}
            >
              {error}
            </div>
          )}

          {/* Step 1: Core Requirements */}
          <div>
            <div
              style={{
                fontSize: '0.8rem',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.07em',
                color: '#C4B5FD',
                marginBottom: '0.75rem',
              }}
            >
              1. What are your requirements?
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: '0.9rem',
              }}
            >
              {TOP_LEVEL_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = selectedSuites.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => toggleSuite(opt.id)}
                    style={{
                      textAlign: 'left',
                      padding: '1.1rem',
                      borderRadius: '12px',
                      border: active
                        ? '1.5px solid #8B5CF6'
                        : '1px solid rgba(196, 181, 253, 0.18)',
                      backgroundColor: active
                        ? 'rgba(139, 92, 246, 0.18)'
                        : 'rgba(255, 255, 255, 0.04)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.55rem',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        width: '100%',
                      }}
                    >
                      <Icon size={22} color={active ? '#C4B5FD' : '#9B96A8'} />
                      <span
                        style={{
                          width: '20px',
                          height: '20px',
                          borderRadius: '6px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: active ? '#8B5CF6' : 'rgba(255,255,255,0.08)',
                          border: active ? 'none' : '1px solid rgba(255,255,255,0.2)',
                        }}
                      >
                        {active && <Check size={13} color="#FFFFFF" />}
                      </span>
                    </div>
                    <div style={{ fontWeight: 600, fontSize: '1rem', color: '#FFFFFF' }}>
                      {opt.title}
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#B8B3C4', lineHeight: 1.4 }}>
                      {opt.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Specific ERP Modules */}
          {hasErp && (
            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '0.75rem',
                  flexWrap: 'wrap',
                  gap: '0.5rem',
                }}
              >
                <span
                  style={{
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    textTransform: 'uppercase',
                    letterSpacing: '0.07em',
                    color: '#C4B5FD',
                  }}
                >
                  2. Which ERP modules do you need? ({selectedErpModules.length} selected)
                </span>
                <button
                  type="button"
                  onClick={handleSelectAllErp}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#C4B5FD',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {selectedErpModules.length === ERP_MODULE_OPTIONS.length
                    ? 'Clear All'
                    : 'Select All ERP Modules'}
                </button>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
                  gap: '0.75rem',
                }}
              >
                {ERP_MODULE_OPTIONS.map((mod) => {
                  const Icon = mod.icon;
                  const active = selectedErpModules.includes(mod.id);
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => toggleErpModule(mod.id)}
                      style={{
                        textAlign: 'left',
                        padding: '0.9rem 1rem',
                        borderRadius: '10px',
                        border: active
                          ? '1.5px solid #8B5CF6'
                          : '1px solid rgba(196, 181, 253, 0.15)',
                        backgroundColor: active
                          ? 'rgba(139, 92, 246, 0.14)'
                          : 'rgba(255, 255, 255, 0.03)',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '0.75rem',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <div style={{ marginTop: '2px', flexShrink: 0 }}>
                        <Icon size={18} color={active ? '#C4B5FD' : '#8E88A0'} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 600, fontSize: '0.92rem', color: '#FFFFFF' }}>
                          {mod.title}
                        </div>
                        <div
                          style={{
                            fontSize: '0.78rem',
                            color: '#A8A2B8',
                            marginTop: '0.2rem',
                            lineHeight: 1.35,
                          }}
                        >
                          {mod.description}
                        </div>
                      </div>
                      <span
                        style={{
                          width: '18px',
                          height: '18px',
                          borderRadius: '5px',
                          flexShrink: 0,
                          marginTop: '2px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: active ? '#8B5CF6' : 'rgba(255,255,255,0.08)',
                          border: active ? 'none' : '1px solid rgba(255,255,255,0.2)',
                        }}
                      >
                        {active && <Check size={12} color="#FFFFFF" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Footer Actions */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '1rem',
              paddingTop: '0.5rem',
              borderTop: '1px solid rgba(196, 181, 253, 0.14)',
            }}
          >
            <button
              type="button"
              onClick={handleSkip}
              style={{
                background: 'none',
                border: 'none',
                color: '#A8A2B8',
                fontSize: '0.88rem',
                cursor: 'pointer',
              }}
            >
              Skip for now
            </button>

            <Button
              type="button"
              onClick={handleContinue}
              style={{
                height: '44px',
                padding: '0 1.5rem',
                background: 'linear-gradient(135deg, #8B5CF6 0%, #7451A6 100%)',
                color: '#FFFFFF',
                borderRadius: '10px',
                fontWeight: 600,
                boxShadow: '0 6px 20px rgba(116, 81, 166, 0.4)',
              }}
            >
              Continue Setup <ArrowRight size={16} />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
