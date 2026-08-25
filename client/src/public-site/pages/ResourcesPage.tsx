import React from 'react';
import { SeoHead } from '../components/SeoHead';
import { ApiFirstSection } from '../sections/ApiFirstSection';
import { ExtensibilitySection } from '../sections/ExtensibilitySection';
import { FinalCTA } from '../sections/FinalCTA';
import { BookOpen, Code2, Shield, FileText, ArrowRight } from 'lucide-react';

export const ResourcesPage: React.FC = () => {
  const resourceCategories = [
    {
      title: 'Developer Documentation',
      description: 'API references, authentication lifecycle, webhook payloads, and SDK usage guidelines.',
      icon: Code2,
      linkText: 'Explore API Docs',
      href: '#api',
    },
    {
      title: 'Module Development Guide',
      description: 'Learn how to create custom business modules, register routes, and contribute permissions.',
      icon: BookOpen,
      linkText: 'Read Developer Guide',
      href: '#guide',
    },
    {
      title: 'Security & Compliance Whitepaper',
      description: 'Detailed breakdown of in-memory token security, tenant isolation, and audit logging architecture.',
      icon: Shield,
      linkText: 'Download Security Specs',
      href: '#security',
    },
    {
      title: 'Release Notes & Platform Changelog',
      description: 'Stay updated on the latest platform milestones, performance optimizations, and upcoming modules.',
      icon: FileText,
      linkText: 'View Changelog',
      href: '#changelog',
    },
  ];

  return (
    <>
      <SeoHead
        title="Developer Resources & Documentation — TarunaERP"
        description="Comprehensive developer resources, API specifications, module guides, and security documentation for TarunaERP."
      />

      {/* Hero */}
      <section className="pub-section" style={{ paddingTop: '5rem', paddingBottom: '3.5rem', textAlign: 'center' }}>
        <div className="pub-container" style={{ maxWidth: '840px' }}>
          <div className="pub-badge-pill primary" style={{ marginBottom: '1rem' }}>
            Knowledge Hub
          </div>
          <h1 className="pub-heading-1" style={{ marginBottom: '1.25rem' }}>
            Developer Resources, Guides & Architecture Specs
          </h1>
          <p className="pub-lead-text">
            Everything you need to integrate, extend, and deploy TarunaERP with total architectural confidence.
          </p>
        </div>
      </section>

      {/* Resource Grid */}
      <section className="pub-section pub-section-alt" style={{ paddingTop: '3.5rem', paddingBottom: '3.5rem' }}>
        <div className="pub-container">
          <div className="pub-grid-2">
            {resourceCategories.map((res) => {
              const Icon = res.icon;
              return (
                <div key={res.title} className="pub-card" style={{ display: 'flex', alignItems: 'flex-start', gap: '1.25rem' }}>
                  <div
                    style={{
                      width: '48px',
                      height: '48px',
                      borderRadius: '12px',
                      backgroundColor: 'var(--pub-primary-light)',
                      color: 'var(--pub-primary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Icon size={24} />
                  </div>
                  <div>
                    <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--pub-text)', marginBottom: '0.4rem' }}>
                      {res.title}
                    </h3>
                    <p style={{ fontSize: '0.875rem', color: 'var(--pub-text-muted)', marginBottom: '1rem', lineHeight: 1.5 }}>
                      {res.description}
                    </p>
                    <a
                      href={res.href}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        fontSize: '0.85rem',
                        fontWeight: 600,
                        color: 'var(--pub-primary)',
                      }}
                    >
                      <span>{res.linkText}</span>
                      <ArrowRight size={14} />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <ApiFirstSection />
      <ExtensibilitySection />
      <FinalCTA />
    </>
  );
};
