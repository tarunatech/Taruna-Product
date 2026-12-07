import React from 'react';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { ROUTES } from '@/constants/routes';

interface OnboardingHeaderProps {
  currentStep: 1 | 2 | 3;
}

const STEPS = [
  { step: 1, label: 'Choose Apps' },
  { step: 2, label: 'Business Info' },
  { step: 3, label: 'Workspace Ready' },
] as const;

export const OnboardingHeader: React.FC<OnboardingHeaderProps> = ({ currentStep }) => {
  return (
    <header
      style={{
        backgroundColor: '#ffffff',
        borderBottom: '1px solid #e2e8f0',
        position: 'sticky',
        top: 0,
        zIndex: 40,
      }}
    >
      <div
        style={{
          maxWidth: '1200px',
          margin: '0 auto',
          padding: '0.85rem 1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          flexWrap: 'wrap',
        }}
      >
        {/* Brand */}
        <Link
          to={ROUTES.HOME}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
            textDecoration: 'none',
            fontWeight: 700,
            fontSize: '1.15rem',
            color: '#0f172a',
          }}
        >
          <div
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              background: 'linear-gradient(135deg, #2563eb, #1e40af)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              fontSize: '1rem',
            }}
          >
            T
          </div>
          <span>
            Taruna<span style={{ color: '#2563eb' }}>ERP</span>
          </span>
        </Link>

        {/* Stepper */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          {STEPS.map((item, idx) => {
            const isDone = currentStep > item.step;
            const isActive = currentStep === item.step;
            return (
              <React.Fragment key={item.step}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <span
                    style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '9999px',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: isDone
                        ? '#16a34a'
                        : isActive
                        ? '#2563eb'
                        : '#f1f5f9',
                      color: isDone || isActive ? '#ffffff' : '#64748b',
                    }}
                  >
                    {isDone ? <Check size={13} /> : item.step}
                  </span>
                  <span
                    style={{
                      fontSize: '0.85rem',
                      fontWeight: isActive ? 600 : 500,
                      color: isActive ? '#0f172a' : isDone ? '#16a34a' : '#64748b',
                    }}
                  >
                    {item.label}
                  </span>
                </div>
                {idx < STEPS.length - 1 && (
                  <span style={{ width: '24px', height: '1px', backgroundColor: '#cbd5e1' }} />
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Sign In Link */}
        <Link
          to={ROUTES.LOGIN}
          style={{
            fontSize: '0.88rem',
            fontWeight: 600,
            color: '#2563eb',
            textDecoration: 'none',
          }}
        >
          Sign In →
        </Link>
      </div>
    </header>
  );
};
