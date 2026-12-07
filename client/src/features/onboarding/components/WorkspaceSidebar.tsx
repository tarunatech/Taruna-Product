import React from 'react';
import { useNavigate } from 'react-router-dom';
import { LayoutGrid, Building2, SlidersHorizontal, LogIn } from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import {
  ERP_MODULE_CATALOG,
  ONBOARDING_CATEGORIES,
} from '../catalog/erpModules';
import type { OnboardingModuleId } from '../types/onboarding.types';

interface WorkspaceSidebarProps {
  isOpen: boolean;
  companyName: string;
  selectedModules: OnboardingModuleId[];
  activeModuleId: OnboardingModuleId | 'overview';
  onSelectModule: (id: OnboardingModuleId | 'overview') => void;
}

export const WorkspaceSidebar: React.FC<WorkspaceSidebarProps> = ({
  isOpen,
  companyName,
  selectedModules,
  activeModuleId,
  onSelectModule,
}) => {
  const navigate = useNavigate();

  const selectedCatalogItems = ERP_MODULE_CATALOG.filter((m) =>
    selectedModules.includes(m.id)
  );

  return (
    <aside
      className="sidebar-scroll"
      style={{
        width: isOpen ? '248px' : '0px',
        minWidth: isOpen ? '248px' : '0px',
        backgroundColor: 'var(--sidebar-bg, #181424)',
        borderRight: isOpen ? '1px solid var(--sidebar-border, #2b253d)' : 'none',
        height: '100vh',
        overflowY: 'auto',
        overflowX: 'hidden',
        transition: 'width 0.22s ease, min-width 0.22s ease',
        display: 'flex',
        flexDirection: 'column',
        flexShrink: 0,
      }}
    >
      {isOpen && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            padding: '1rem 0.75rem',
          }}
        >
          {/* Brand Header */}
          <div
            onClick={() => onSelectModule('overview')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.65rem',
              padding: '0.25rem 0.4rem 1rem 0.4rem',
              cursor: 'pointer',
            }}
          >
            <img
              src="/taruna_logo.png"
              alt="TarunaERP Logo"
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                objectFit: 'contain',
              }}
            />
            <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15 }}>
              <span style={{ color: '#FFFFFF', fontWeight: 700, fontSize: '0.95rem' }}>
                Taruna ERP
              </span>
              <span
                style={{
                  color: '#9B96A8',
                  fontSize: '0.625rem',
                  fontWeight: 600,
                  letterSpacing: '0.08em',
                  marginTop: '2px',
                }}
              >
                WORKSPACE
              </span>
            </div>
          </div>

          {/* Workspace / Company Switcher Area */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.65rem',
              padding: '0.65rem 0.75rem',
              borderRadius: '10px',
              backgroundColor: 'rgba(255, 255, 255, 0.06)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              marginBottom: '1.15rem',
            }}
          >
            <div
              style={{
                width: '30px',
                height: '30px',
                borderRadius: '8px',
                backgroundColor: '#2563eb',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Building2 size={16} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  color: '#FFFFFF',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {companyName || 'My Workspace'}
              </div>
              <div style={{ color: '#9B96A8', fontSize: '0.7rem' }}>
                {selectedCatalogItems.length} apps enabled
              </div>
            </div>
          </div>

          {/* Overview Item */}
          <button
            type="button"
            onClick={() => onSelectModule('overview')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.65rem',
              padding: '0.55rem 0.65rem',
              borderRadius: '8px',
              border: 'none',
              backgroundColor:
                activeModuleId === 'overview'
                  ? 'var(--sidebar-active, rgba(37, 99, 235, 0.22))'
                  : 'transparent',
              color: activeModuleId === 'overview' ? '#FFFFFF' : '#B8B3C4',
              fontWeight: activeModuleId === 'overview' ? 600 : 400,
              fontSize: '0.85rem',
              cursor: 'pointer',
              width: '100%',
              textAlign: 'left',
              marginBottom: '0.75rem',
            }}
          >
            <LayoutGrid
              size={16}
              color={activeModuleId === 'overview' ? '#60a5fa' : '#8E88A0'}
            />
            <span>Workspace Home</span>
          </button>

          {/* Dynamically Rendered Selected Categories & Modules */}
          {ONBOARDING_CATEGORIES.map((category) => {
            const items = selectedCatalogItems.filter((m) => m.category === category);
            if (items.length === 0) return null;

            return (
              <div
                key={category}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.2rem',
                  marginBottom: '1rem',
                }}
              >
                <div style={{ padding: '0.25rem 0.6rem 0.35rem' }}>
                  <span
                    style={{
                      fontSize: '0.64rem',
                      fontWeight: 600,
                      color: '#8A8498',
                      textTransform: 'uppercase',
                      letterSpacing: '0.07em',
                    }}
                  >
                    {category}
                  </span>
                </div>
                {items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeModuleId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectModule(item.id)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '0.52rem 0.65rem',
                        borderRadius: '8px',
                        border: 'none',
                        backgroundColor: isActive
                          ? 'var(--sidebar-active, rgba(37, 99, 235, 0.22))'
                          : 'transparent',
                        color: isActive ? '#FFFFFF' : '#B8B3C4',
                        fontWeight: isActive ? 500 : 400,
                        fontSize: '0.84rem',
                        cursor: 'pointer',
                        width: '100%',
                        textAlign: 'left',
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                        <Icon size={16} color={isActive ? '#60a5fa' : '#8E88A0'} />
                        <span>{item.name}</span>
                      </span>
                      {isActive && (
                        <span
                          style={{
                            width: '5px',
                            height: '5px',
                            borderRadius: '9999px',
                            backgroundColor: '#60a5fa',
                          }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}

          {/* Bottom Actions */}
          <div
            style={{
              marginTop: 'auto',
              paddingTop: '1rem',
              borderTop: '1px solid rgba(255,255,255,0.08)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.4rem',
            }}
          >
            <button
              type="button"
              onClick={() => navigate(ROUTES.ONBOARDING_APPS)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.6rem',
                padding: '0.52rem 0.65rem',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: 'transparent',
                color: '#B8B3C4',
                fontSize: '0.83rem',
                cursor: 'pointer',
                width: '100%',
                textAlign: 'left',
              }}
            >
              <SlidersHorizontal size={15} color="#8E88A0" />
              <span>Modify Selected Apps</span>
            </button>

            <button
              type="button"
              onClick={() => navigate(ROUTES.LOGIN)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.6rem',
                padding: '0.52rem 0.65rem',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: 'transparent',
                color: '#B8B3C4',
                fontSize: '0.83rem',
                cursor: 'pointer',
                width: '100%',
                textAlign: 'left',
              }}
            >
              <LogIn size={15} color="#8E88A0" />
              <span>Sign In to Live Account</span>
            </button>
          </div>
        </div>
      )}
    </aside>
  );
};
