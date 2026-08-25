import React from 'react';
import { Layers, Zap, Shield, Cpu, RefreshCw, BarChart2 } from 'lucide-react';

export const WhyTarunaERP: React.FC = () => {
  const reasons = [
    {
      title: 'Modular By Design',
      description: 'Never pay for bloated features you do not need. Activate CRM, Sales, Inventory, or HR with one click.',
      icon: Layers,
      color: '#2563eb',
    },
    {
      title: 'Blazing Fast Response Times',
      description: 'Built on modern React and TypeScript with optimistic client state and asynchronous background task processing.',
      icon: Zap,
      color: '#f59e0b',
    },
    {
      title: 'Tenant-Isolated Multi-Tenancy',
      description: 'Strict logical database row filtering ensuring zero data leaks between companies, branches, and subsidiaries.',
      icon: Shield,
      color: '#16a34a',
    },
    {
      title: 'Event-Driven Async Architecture',
      description: 'Platform Event Bus delivers reliable cross-module decoupled events with zero tight database coupling.',
      icon: RefreshCw,
      color: '#8b5cf6',
    },
    {
      title: 'Indian Compliance + Global Standards',
      description: 'Native design for GST rates, E-Way bills, and TDS schedules combined with multi-currency international support.',
      icon: BarChart2,
      color: '#ec4899',
    },
    {
      title: 'Developer Friendly & API-First',
      description: 'Complete OpenAPI schemas, in-memory token security, and clean extension hooks for custom enterprise integrations.',
      icon: Cpu,
      color: '#06b6d4',
    },
  ];

  return (
    <section className="pub-section pub-section-alt">
      <div className="pub-container">
        {/* Header */}
        <div className="pub-section-header">
          <div className="pub-badge-pill primary" style={{ marginBottom: '1rem' }}>
            Why Choose TarunaERP
          </div>
          <h2 className="pub-heading-2" style={{ marginBottom: '1rem' }}>
            Engineered for Modern Growing Enterprises
          </h2>
          <p className="pub-lead-text">
            Say goodbye to slow, rigid legacy ERP software. Experience speed, clarity, and modular control designed for 2026.
          </p>
        </div>

        {/* Reasons Grid */}
        <div className="pub-grid-3">
          {reasons.map((r) => {
            const Icon = r.icon;
            return (
              <div
                key={r.title}
                className="pub-card"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.75rem',
                }}
              >
                <div
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '10px',
                    backgroundColor: `${r.color}15`,
                    color: r.color,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon size={22} />
                </div>

                <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--pub-text)' }}>
                  {r.title}
                </h3>

                <p style={{ fontSize: '0.875rem', color: 'var(--pub-text-muted)', lineHeight: 1.5 }}>
                  {r.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
