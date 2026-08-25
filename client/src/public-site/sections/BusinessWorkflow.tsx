import React from 'react';
import { WORKFLOW_STEPS } from '../data/workflowData';
import {
  LucideIcon,
  MessageSquare,
  Users,
  FileText,
  CheckCircle2,
  Boxes,
  Truck,
  Receipt,
  BarChart3,
} from 'lucide-react';

const iconMap: Record<string, LucideIcon> = {
  MessageSquare,
  Users,
  FileText,
  CheckCircle2,
  Boxes,
  Truck,
  Receipt,
  BarChart3,
};

export const BusinessWorkflow: React.FC = () => {
  return (
    <section className="pub-section pub-section-alt">
      <div className="pub-container">
        {/* Header */}
        <div className="pub-section-header">
          <div className="pub-badge-pill success" style={{ marginBottom: '1rem' }}>
            Connected Operations
          </div>
          <h2 className="pub-heading-2" style={{ marginBottom: '1rem' }}>
            End-to-End Business Flow with Zero Data Silos
          </h2>
          <p className="pub-lead-text">
            From the initial customer WhatsApp inquiry to final tax-compliant ledger posting, information cascades instantly across all operational touchpoints.
          </p>
        </div>

        {/* Workflow Steps Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
            gap: '1.25rem',
          }}
        >
          {WORKFLOW_STEPS.map((step) => {
            const Icon = iconMap[step.icon] || CheckCircle2;

            return (
              <div
                key={step.stepNumber}
                className="pub-card"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.85rem',
                  padding: '1.5rem',
                  position: 'relative',
                }}
              >
                {/* Step Number & Badge */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      backgroundColor: 'var(--pub-primary-light)',
                      color: 'var(--pub-primary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 700,
                      fontSize: '0.85rem',
                    }}
                  >
                    0{step.stepNumber}
                  </div>
                  <span
                    style={{
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                      color: '#16a34a',
                      backgroundColor: '#f0fdf4',
                      padding: '0.2rem 0.5rem',
                      borderRadius: '4px',
                    }}
                  >
                    {step.badge}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Icon size={18} color="var(--pub-primary)" />
                  <h4 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--pub-text)' }}>
                    {step.title}
                  </h4>
                </div>

                <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--pub-primary)' }}>
                  {step.module}
                </span>

                <p style={{ fontSize: '0.825rem', color: 'var(--pub-text-muted)', lineHeight: 1.5 }}>
                  {step.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
