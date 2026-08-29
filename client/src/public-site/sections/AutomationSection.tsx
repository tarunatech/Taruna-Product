import React from 'react';
import { PlayCircle, GitFork, CheckCheck, Bell, Shield, Activity, ArrowDown } from 'lucide-react';

export const AutomationSection: React.FC = () => {
  return (
    <section className="pub-section pub-section-alt">
      <div className="pub-container">
        {/* Header */}
        <div className="pub-section-header">
          <div className="pub-badge-pill warning" style={{ marginBottom: '1rem' }}>
            Coming Soon • Phase 5 Workflow Engine
          </div>
          <h2 className="pub-heading-2" style={{ marginBottom: '1rem' }}>
            Event-Driven Business Rules & Automated Escalations
          </h2>
          <p className="pub-lead-text">
            Configure visual triggers, policy conditions, and automated notifications without writing backend code.
          </p>
        </div>

        {/* Conceptual Visual Flow Builder */}
        <div
          style={{
            maxWidth: '680px',
            margin: '0 auto',
            backgroundColor: '#ffffff',
            border: '1px solid var(--pub-border)',
            borderRadius: '16px',
            padding: '2rem',
            boxShadow: 'var(--pub-shadow-lg)',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.25rem',
            alignItems: 'center',
          }}
        >
          {/* Trigger Node */}
          <div
            style={{
              width: '100%',
              backgroundColor: '#eff6ff',
              border: '1px solid #bfdbfe',
              borderRadius: '10px',
              padding: '1rem 1.25rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <PlayCircle size={20} color="#2563eb" />
              <div>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#1e40af', textTransform: 'uppercase' }}>
                  WHEN (Trigger)
                </span>
                <div style={{ fontSize: '0.95rem', fontWeight: 600, color: '#0f172a' }}>
                  Sales Order Created
                </div>
              </div>
            </div>
            <span style={{ fontSize: '0.7rem', backgroundColor: '#dbeafe', color: '#1e40af', padding: '0.2rem 0.5rem', borderRadius: '4px', fontWeight: 600 }}>
              sales.order.created
            </span>
          </div>

          <ArrowDown size={20} color="#94a3b8" />

          {/* Condition Node */}
          <div
            style={{
              width: '100%',
              backgroundColor: '#fffbeb',
              border: '1px solid #fde68a',
              borderRadius: '10px',
              padding: '1rem 1.25rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <GitFork size={20} color="#d97706" />
              <div>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#b45309', textTransform: 'uppercase' }}>
                  IF (Condition Evaluator)
                </span>
                <div style={{ fontSize: '0.95rem', fontWeight: 600, color: '#0f172a' }}>
                  Order Total Amount &gt; ₹1,00,000
                </div>
              </div>
            </div>
            <span style={{ fontSize: '0.7rem', backgroundColor: '#fef3c7', color: '#b45309', padding: '0.2rem 0.5rem', borderRadius: '4px', fontWeight: 600 }}>
              Threshold Rule
            </span>
          </div>

          <ArrowDown size={20} color="#94a3b8" />

          {/* Actions Container */}
          <div
            style={{
              width: '100%',
              backgroundColor: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '10px',
              padding: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.75rem',
            }}
          >
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', marginBottom: '0.25rem' }}>
              THEN (Automated Actions Dispatched)
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.6rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.825rem', color: '#0f172a', backgroundColor: '#ffffff', padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                <CheckCheck size={16} color="#16a34a" />
                <span>Require Manager Approval</span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.825rem', color: '#0f172a', backgroundColor: '#ffffff', padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                <Bell size={16} color="#2563eb" />
                <span>Notify Approver (In-App & Email)</span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.825rem', color: '#0f172a', backgroundColor: '#ffffff', padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                <Activity size={16} color="#8b5cf6" />
                <span>Create Entity Activity Timeline</span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.825rem', color: '#0f172a', backgroundColor: '#ffffff', padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                <Shield size={16} color="#f59e0b" />
                <span>Record Platform Audit Log</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
