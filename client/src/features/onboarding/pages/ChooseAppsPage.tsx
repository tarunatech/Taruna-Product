import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CheckSquare, XSquare } from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { useAuth } from '@/features/auth/hooks/useAuth';
import {
  ERP_MODULE_CATALOG,
  ONBOARDING_CATEGORIES,
  hasAtLeastOneProductModule,
} from '../catalog/erpModules';
import type { OnboardingModuleId } from '../types/onboarding.types';
import { getOnboardingState, saveSelectedModules } from '../utils/onboardingStorage';
import { OnboardingHeader } from '../components/OnboardingHeader';
import { ModuleCard } from '../components/ModuleCard';

export const ChooseAppsPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [selectedIds, setSelectedIds] = useState<OnboardingModuleId[]>(
    () => getOnboardingState(user?.id).selectedModules
  );
  const [selectionError, setSelectionError] = useState('');

  const toggleModule = (id: OnboardingModuleId) => {
    setSelectionError('');
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    setSelectionError('');
    setSelectedIds(ERP_MODULE_CATALOG.map((m) => m.id));
  };

  const handleClear = () => {
    setSelectionError('');
    setSelectedIds([]);
  };

  const handleContinue = () => {
    if (!hasAtLeastOneProductModule(selectedIds)) {
      setSelectionError(
        'Please select at least one business or web module (Website, E-Commerce, CRM, Sales, Purchase, Inventory, or HR).'
      );
      return;
    }
    saveSelectedModules(selectedIds, user?.id);
    navigate(ROUTES.ONBOARDING_GET_STARTED);
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: '#f8fafc',
        color: '#0f172a',
        paddingBottom: '6.5rem',
      }}
    >
      <OnboardingHeader currentStep={1} />

      <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '2.5rem 1.5rem 1rem' }}>
        {/* Page Heading */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            flexWrap: 'wrap',
            gap: '1.25rem',
            marginBottom: '2.25rem',
          }}
        >
          <div style={{ maxWidth: '640px' }}>
            <h1
              style={{
                fontSize: '2.2rem',
                fontWeight: 800,
                color: '#0f172a',
                letterSpacing: '-0.02em',
                marginBottom: '0.5rem',
              }}
            >
              Build Your Perfect ERP
            </h1>
            <p style={{ fontSize: '1.05rem', color: '#64748b', lineHeight: 1.5 }}>
              Choose the applications your business needs. Start with what matters and expand anytime.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handleSelectAll}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.55rem 0.95rem',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#ffffff',
                color: '#334155',
                fontSize: '0.86rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <CheckSquare size={15} color="#2563eb" />
              Select All
            </button>
            <button
              type="button"
              onClick={handleClear}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.55rem 0.95rem',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#ffffff',
                color: '#64748b',
                fontSize: '0.86rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <XSquare size={15} />
              Clear Selection
            </button>
          </div>
        </div>

        {/* Categorized Module Sections */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2.25rem' }}>
          {ONBOARDING_CATEGORIES.map((category) => {
            const modules = ERP_MODULE_CATALOG.filter((m) => m.category === category);
            if (modules.length === 0) return null;

            return (
              <section key={category}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.6rem',
                    marginBottom: '1rem',
                    paddingBottom: '0.5rem',
                    borderBottom: '1px solid #e2e8f0',
                  }}
                >
                  <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#1e293b' }}>
                    {category}
                  </h2>
                  <span
                    style={{
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      padding: '0.15rem 0.55rem',
                      borderRadius: '9999px',
                      backgroundColor: '#e2e8f0',
                      color: '#475569',
                    }}
                  >
                    {modules.length}
                  </span>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
                    gap: '1rem',
                  }}
                >
                  {modules.map((mod) => (
                    <ModuleCard
                      key={mod.id}
                      module={mod}
                      selected={selectedIds.includes(mod.id)}
                      onToggle={toggleModule}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>

      {/* Fixed Bottom Action Bar */}
      <div
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          backgroundColor: 'rgba(255, 255, 255, 0.96)',
          backdropFilter: 'blur(10px)',
          borderTop: '1px solid #e2e8f0',
          boxShadow: '0 -8px 24px rgba(15, 23, 42, 0.08)',
          zIndex: 50,
        }}
      >
        <div
          style={{
            maxWidth: '1200px',
            margin: '0 auto',
            padding: '1rem 1.5rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                minWidth: '30px',
                height: '30px',
                padding: '0 0.5rem',
                borderRadius: '8px',
                backgroundColor: selectedIds.length > 0 ? '#eff6ff' : '#f1f5f9',
                color: selectedIds.length > 0 ? '#2563eb' : '#64748b',
                fontWeight: 700,
                fontSize: '0.92rem',
              }}
            >
              {selectedIds.length}
            </span>
            <span style={{ fontWeight: 600, color: '#0f172a', fontSize: '0.95rem' }}>
              {selectedIds.length === 1
                ? '1 Application Selected'
                : `${selectedIds.length} Applications Selected`}
            </span>
            {selectionError && (
              <span style={{ fontSize: '0.84rem', color: '#dc2626', fontWeight: 500 }}>
                {selectionError}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={!hasAtLeastOneProductModule(selectedIds)}
            onClick={handleContinue}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.75rem 1.65rem',
              borderRadius: '10px',
              border: 'none',
              backgroundColor: hasAtLeastOneProductModule(selectedIds) ? '#2563eb' : '#cbd5e1',
              color: '#ffffff',
              fontSize: '0.95rem',
              fontWeight: 600,
              cursor: hasAtLeastOneProductModule(selectedIds) ? 'pointer' : 'not-allowed',
              boxShadow:
                hasAtLeastOneProductModule(selectedIds)
                  ? '0 6px 16px -4px rgba(37, 99, 235, 0.45)'
                  : 'none',
            }}
          >
            <span>Continue</span>
            <ArrowRight size={17} />
          </button>
        </div>
      </div>
    </div>
  );
};
