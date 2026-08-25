import React from 'react';
import { SECURITY_FEATURES } from '../data/securityData';
import { LucideIcon, ShieldCheck, Lock, Building2, KeyRound, FileSpreadsheet, Laptop, CheckCircle2 } from 'lucide-react';

const iconMap: Record<string, LucideIcon> = {
  ShieldCheck,
  Lock,
  Building2,
  KeyRound,
  FileSpreadsheet,
  Laptop,
};

export const SecuritySection: React.FC = () => {
  return (
    <section id="security" className="pub-section">
      <div className="pub-container">
        {/* Header */}
        <div className="pub-section-header">
          <div className="pub-badge-pill success" style={{ marginBottom: '1rem' }}>
            Enterprise Security Foundation
          </div>
          <h2 className="pub-heading-2" style={{ marginBottom: '1rem' }}>
            Zero Compromise on Data Privacy, Isolation & Access Control
          </h2>
          <p className="pub-lead-text">
            Every transaction in TarunaERP is fortified by battle-tested architecture guarantees verified directly at the database and middleware layers.
          </p>
        </div>

        {/* Security Feature Grid */}
        <div className="pub-grid-3">
          {SECURITY_FEATURES.map((sec) => {
            const Icon = iconMap[sec.icon] || ShieldCheck;

            return (
              <div
                key={sec.id}
                className="pub-card"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.85rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div
                    style={{
                      width: '42px',
                      height: '42px',
                      borderRadius: '10px',
                      backgroundColor: '#f0fdf4',
                      color: '#16a34a',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Icon size={22} />
                  </div>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      color: '#16a34a',
                      backgroundColor: '#f0fdf4',
                      padding: '0.2rem 0.5rem',
                      borderRadius: '4px',
                      border: '1px solid #bbf7d0',
                    }}
                  >
                    <CheckCircle2 size={12} />
                    <span>{sec.verificationBadge}</span>
                  </span>
                </div>

                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--pub-text)' }}>
                  {sec.title}
                </h3>

                <p style={{ fontSize: '0.85rem', color: 'var(--pub-text-muted)', lineHeight: 1.5 }}>
                  {sec.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
