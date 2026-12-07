import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles, CheckCircle2, ShieldCheck, Zap } from 'lucide-react';
import { DashboardPreview } from '../components/mockups/DashboardPreview';

export const HeroSection: React.FC = () => {
  return (
    <section className="pub-section" style={{ paddingTop: '4rem', paddingBottom: '5rem', position: 'relative', overflow: 'hidden' }}>
      {/* Background Gradient Decorative Glows */}
      <div
        style={{
          position: 'absolute',
          top: '-10%',
          left: '50%',
          transform: 'translateX(-50%)',
          width: '800px',
          height: '400px',
          background: 'radial-gradient(circle, rgba(37, 99, 235, 0.12) 0%, rgba(248, 250, 252, 0) 70%)',
          pointerEvents: 'none',
          zIndex: 0,
        }}
      />

      <div className="pub-container" style={{ position: 'relative', zIndex: 1 }}>
        {/* Top Announcement Badge */}
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1.75rem' }}>
          <div className="pub-badge-pill primary" style={{ gap: '0.5rem', padding: '0.4rem 1rem' }}>
            <Sparkles size={14} />
            <span>Next-Gen Enterprise ERP Platform</span>
          </div>
        </div>

        {/* Main Headline & Description */}
        <div style={{ textAlign: 'center', maxWidth: '880px', margin: '0 auto 2.5rem auto' }}>
          <h1 className="pub-heading-1" style={{ marginBottom: '1.25rem' }}>
            One Business Platform.{' '}
            <span
              style={{
                background: 'linear-gradient(135deg, #2563eb, #1e40af)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              Every Process Connected.
            </span>
          </h1>

          <p className="pub-lead-text" style={{ maxWidth: '720px', margin: '0 auto' }}>
            Manage customers, sales, inventory, purchasing, finance and operations
            from one powerful, extensible business platform.
          </p>
        </div>

        {/* Action Buttons */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '1rem',
            flexWrap: 'wrap',
            marginBottom: '3rem',
          }}
        >
          <Link to="/onboarding/apps" className="pub-btn pub-btn-primary pub-btn-lg">
            <span>Start Free</span>
            <ArrowRight size={18} />
          </Link>
          <a href="#modules" className="pub-btn pub-btn-secondary pub-btn-lg">
            Explore Platform
          </a>
        </div>

        {/* Trust Badges */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '2rem',
            flexWrap: 'wrap',
            marginBottom: '4rem',
            fontSize: '0.875rem',
            color: '#64748b',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <CheckCircle2 size={16} color="#16a34a" />
            <span>Multi-Tenant Architecture</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <ShieldCheck size={16} color="#2563eb" />
            <span>Granular RBAC Security</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Zap size={16} color="#f59e0b" />
            <span>Event-Driven Performance</span>
          </div>
        </div>

        {/* Interactive Dashboard Mockup Visual */}
        <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
          <DashboardPreview />
        </div>
      </div>
    </section>
  );
};
