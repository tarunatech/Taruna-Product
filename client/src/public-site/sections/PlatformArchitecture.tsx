import React from 'react';
import { Shield, Cpu, Radio, Wrench, Box } from 'lucide-react';

export const PlatformArchitecture: React.FC = () => {
  const layers = [
    {
      level: 'Top Layer',
      title: 'Business Feature Modules',
      description: 'Domain-driven business applications operating in isolated namespaces with explicit service contracts.',
      components: ['CRM', 'Sales & Orders', 'Inventory & Warehousing', 'Purchase & Vendors', 'Finance & Accounting', 'HR & Payroll'],
      icon: Box,
      color: '#3b82f6',
      bg: '#eff6ff',
    },
    {
      level: 'Platform Services',
      title: 'Shared Platform Services',
      description: 'Centralized utilities providing consistent capabilities to all business modules.',
      components: ['Notification Engine', 'Audit Trail Logging', 'Attachment / File Store', 'Tenant Settings Service', 'Activity Timeline'],
      icon: Wrench,
      color: '#8b5cf6',
      bg: '#f5f3ff',
    },
    {
      level: 'Event Communication',
      title: 'Immutable Platform Event Bus',
      description: 'Asynchronous pub/sub backbone with wildcards, payload deep-freeze, and tenant isolation guarantee.',
      components: ['Wildcard Topic Matching', 'Tenant Scope Isolation', 'Dead Letter Handling', 'Event Subscriptions Registry'],
      icon: Radio,
      color: '#ec4899',
      bg: '#fdf2f8',
    },
    {
      level: 'Module Orchestration',
      title: 'Module Lifecycle & Dependency Registry',
      description: 'Topological dependency resolution for deterministic startup, route auto-mounting, and graceful shutdown.',
      components: ['Topological Sort Algorithm', 'Dynamic Route Injection', 'Permission Catalog Exporter', 'Health Monitor'],
      icon: Cpu,
      color: '#10b981',
      bg: '#f0fdf4',
    },
    {
      level: 'Core Platform Foundation',
      title: 'Identity, RBAC & Multi-Tenant Isolation',
      description: 'Stateless JWT auth with HttpOnly refresh cookies, granular permission matrix, and strict tenant row isolation.',
      components: ['HttpOnly Refresh Cookies', 'Granular Action Permissions', 'Organization Membership', 'Audit Interceptors'],
      icon: Shield,
      color: '#f59e0b',
      bg: '#fffbeb',
    },
  ];

  return (
    <section id="architecture" className="pub-section">
      <div className="pub-container">
        {/* Header */}
        <div className="pub-section-header">
          <div className="pub-badge-pill primary" style={{ marginBottom: '1rem' }}>
            Engineering Architecture
          </div>
          <h2 className="pub-heading-2" style={{ marginBottom: '1rem' }}>
            Built for Scalability, Extensibility & Strict Tenant Security
          </h2>
          <p className="pub-lead-text">
            TarunaERP is architected as an event-driven modular monolith that scales cleanly from a single business unit to distributed multi-company enterprises.
          </p>
        </div>

        {/* Architecture Stack Representation */}
        <div style={{ maxWidth: '940px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {layers.map((layer, idx) => {
            const Icon = layer.icon;
            return (
              <div
                key={layer.title}
                style={{
                  backgroundColor: '#ffffff',
                  border: '1px solid var(--pub-border)',
                  borderRadius: '14px',
                  padding: '1.5rem 1.75rem',
                  boxShadow: 'var(--pub-shadow-sm)',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '1.5rem',
                  position: 'relative',
                  transition: 'all 0.2s ease',
                }}
              >
                {/* Icon Column */}
                <div
                  style={{
                    width: '46px',
                    height: '46px',
                    borderRadius: '10px',
                    backgroundColor: layer.bg,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    color: layer.color,
                  }}
                >
                  <Icon size={22} color={layer.color} />
                </div>

                {/* Content Column */}
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.35rem' }}>
                    <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--pub-text)' }}>
                      {layer.title}
                    </h3>
                    <span
                      style={{
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        color: layer.color,
                        backgroundColor: layer.bg,
                        padding: '0.2rem 0.6rem',
                        borderRadius: '9999px',
                      }}
                    >
                      Layer {5 - idx}
                    </span>
                  </div>

                  <p style={{ fontSize: '0.875rem', color: 'var(--pub-text-muted)', marginBottom: '0.85rem' }}>
                    {layer.description}
                  </p>

                  {/* Component Chips */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                    {layer.components.map((comp) => (
                      <span
                        key={comp}
                        style={{
                          fontSize: '0.775rem',
                          backgroundColor: '#f8fafc',
                          border: '1px solid #e2e8f0',
                          color: '#334155',
                          padding: '0.25rem 0.65rem',
                          borderRadius: '6px',
                          fontWeight: 500,
                        }}
                      >
                        {comp}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
