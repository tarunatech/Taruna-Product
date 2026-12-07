import React from 'react';
import { Check } from 'lucide-react';
import type { ErpModuleCatalogItem } from '../catalog/erpModules';

interface ModuleCardProps {
  module: ErpModuleCatalogItem;
  selected: boolean;
  onToggle: (id: ErpModuleCatalogItem['id']) => void;
}

export const ModuleCard: React.FC<ModuleCardProps> = ({ module, selected, onToggle }) => {
  const Icon = module.icon;

  return (
    <button
      type="button"
      onClick={() => onToggle(module.id)}
      aria-pressed={selected}
      style={{
        textAlign: 'left',
        padding: '1.25rem',
        borderRadius: '14px',
        border: selected ? '2px solid #2563eb' : '1px solid #e2e8f0',
        backgroundColor: selected ? '#eff6ff' : '#ffffff',
        boxShadow: selected
          ? '0 8px 20px -6px rgba(37, 99, 235, 0.22)'
          : '0 1px 3px rgba(15, 23, 42, 0.05)',
        cursor: 'pointer',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.75rem',
        transition: 'all 0.16s ease',
        position: 'relative',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
        }}
      >
        <div
          style={{
            width: '44px',
            height: '44px',
            borderRadius: '11px',
            backgroundColor: selected ? '#2563eb' : '#f1f5f9',
            color: selected ? '#ffffff' : module.accentColor,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'all 0.16s ease',
          }}
        >
          <Icon size={22} />
        </div>

        <span
          style={{
            width: '22px',
            height: '22px',
            borderRadius: '9999px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: selected ? '#2563eb' : '#ffffff',
            border: selected ? '2px solid #2563eb' : '1.5px solid #cbd5e1',
            color: '#ffffff',
            transition: 'all 0.16s ease',
          }}
        >
          {selected && <Check size={13} strokeWidth={2.8} />}
        </span>
      </div>

      <div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem',
            marginBottom: '0.25rem',
          }}
        >
          <span
            style={{
              fontSize: '1.02rem',
              fontWeight: 700,
              color: '#0f172a',
            }}
          >
            {module.name}
          </span>
          {module.availabilityStatus === 'preview' && (
            <span
              style={{
                fontSize: '0.68rem',
                fontWeight: 600,
                padding: '0.12rem 0.45rem',
                borderRadius: '9999px',
                backgroundColor: '#fef3c7',
                color: '#92400e',
                border: '1px solid #fde68a',
                whiteSpace: 'nowrap',
              }}
            >
              {module.availabilityLabel || 'Preview'}
            </span>
          )}
        </div>
        <div
          style={{
            fontSize: '0.84rem',
            color: '#64748b',
            lineHeight: 1.45,
          }}
        >
          {module.description}
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginTop: 'auto' }}>
        {module.submodules.slice(0, 3).map((sub) => (
          <span
            key={sub}
            style={{
              fontSize: '0.72rem',
              fontWeight: 500,
              padding: '0.15rem 0.5rem',
              borderRadius: '6px',
              backgroundColor: selected ? '#dbeafe' : '#f8fafc',
              color: selected ? '#1e40af' : '#475569',
              border: '1px solid',
              borderColor: selected ? '#bfdbfe' : '#e2e8f0',
            }}
          >
            {sub}
          </span>
        ))}
      </div>
    </button>
  );
};
