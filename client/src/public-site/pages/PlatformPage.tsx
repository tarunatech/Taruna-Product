import React from 'react';
import { SeoHead } from '../components/SeoHead';
import { PlatformArchitecture } from '../sections/PlatformArchitecture';
import { SecuritySection } from '../sections/SecuritySection';
import { ApiFirstSection } from '../sections/ApiFirstSection';
import { ExtensibilitySection } from '../sections/ExtensibilitySection';
import { FinalCTA } from '../sections/FinalCTA';
import { Cpu, Radio, Shield } from 'lucide-react';

export const PlatformPage: React.FC = () => {
  return (
    <>
      <SeoHead
        title="Platform Architecture & Foundation — TarunaERP"
        description="Explore the technical foundation of TarunaERP: Event-driven architecture, RBAC, tenant organization isolation, and dynamic module registries."
      />

      {/* Hero */}
      <section className="pub-section" style={{ paddingTop: '5rem', paddingBottom: '3.5rem', textAlign: 'center' }}>
        <div className="pub-container" style={{ maxWidth: '840px' }}>
          <div className="pub-badge-pill primary" style={{ marginBottom: '1rem' }}>
            Enterprise Cloud Foundation
          </div>
          <h1 className="pub-heading-1" style={{ marginBottom: '1.25rem' }}>
            The Modern Foundation for Connected Business Operations
          </h1>
          <p className="pub-lead-text">
            Built as a modular monolith with decoupled event communications, strict tenant boundaries, and an extensible service layer.
          </p>
        </div>
      </section>

      {/* Key Highlights */}
      <section className="pub-section pub-section-alt" style={{ paddingTop: '3.5rem', paddingBottom: '3.5rem' }}>
        <div className="pub-container">
          <div className="pub-grid-3">
            <div className="pub-card">
              <Cpu size={28} color="#2563eb" style={{ marginBottom: '1rem' }} />
              <h3 className="pub-heading-3" style={{ marginBottom: '0.5rem' }}>Topological Module Registry</h3>
              <p style={{ fontSize: '0.875rem', color: 'var(--pub-text-muted)', lineHeight: 1.6 }}>
                Modules register dependencies and initialize in strict dependency order, mounting isolated route trees and permissions automatically.
              </p>
            </div>

            <div className="pub-card">
              <Radio size={28} color="#ec4899" style={{ marginBottom: '1rem' }} />
              <h3 className="pub-heading-3" style={{ marginBottom: '0.5rem' }}>Decoupled Event Bus</h3>
              <p style={{ fontSize: '0.875rem', color: 'var(--pub-text-muted)', lineHeight: 1.6 }}>
                Tenant-scoped domain events allow business modules to synchronize and trigger actions asynchronously without direct cross-database dependencies.
              </p>
            </div>

            <div className="pub-card">
              <Shield size={28} color="#16a34a" style={{ marginBottom: '1rem' }} />
              <h3 className="pub-heading-3" style={{ marginBottom: '0.5rem' }}>Tenant Isolation by Default</h3>
              <p style={{ fontSize: '0.875rem', color: 'var(--pub-text-muted)', lineHeight: 1.6 }}>
                Every database table and API request is validated against the active organization context, ensuring foolproof isolation across tenants.
              </p>
            </div>
          </div>
        </div>
      </section>

      <PlatformArchitecture />
      <SecuritySection />
      <ApiFirstSection />
      <ExtensibilitySection />
      <FinalCTA />
    </>
  );
};
