import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck, Sparkles } from 'lucide-react';

export const FinalCTA: React.FC = () => {
  return (
    <section className="pub-section" style={{ paddingBottom: '6rem' }}>
      <div className="pub-container">
        <div
          style={{
            background: 'linear-gradient(135deg, #1e40af 0%, #2563eb 50%, #3b82f6 100%)',
            borderRadius: '24px',
            padding: '4.5rem 2.5rem',
            textAlign: 'center',
            color: '#ffffff',
            boxShadow: '0 20px 40px -15px rgba(37, 99, 235, 0.4)',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          {/* Subtle Background Rings */}
          <div
            style={{
              position: 'absolute',
              top: '-50%',
              left: '-20%',
              width: '500px',
              height: '500px',
              borderRadius: '50%',
              border: '2px solid rgba(255, 255, 255, 0.1)',
              pointerEvents: 'none',
            }}
          />
          <div
            style={{
              position: 'absolute',
              bottom: '-50%',
              right: '-20%',
              width: '600px',
              height: '600px',
              borderRadius: '50%',
              border: '2px solid rgba(255, 255, 255, 0.08)',
              pointerEvents: 'none',
            }}
          />

          <div style={{ position: 'relative', zIndex: 1, maxWidth: '720px', margin: '0 auto' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                backgroundColor: 'rgba(255, 255, 255, 0.15)',
                backdropFilter: 'blur(8px)',
                padding: '0.35rem 0.85rem',
                borderRadius: '9999px',
                fontSize: '0.8rem',
                fontWeight: 600,
                marginBottom: '1.5rem',
              }}
            >
              <Sparkles size={14} />
              <span>Ready for Immediate Deployment</span>
            </div>

            <h2
              className="pub-heading-2"
              style={{ color: '#ffffff', marginBottom: '1.25rem' }}
            >
              Transform Your Business Operations with TarunaERP Today
            </h2>

            <p
              style={{
                fontSize: '1.15rem',
                color: '#e0e7ff',
                marginBottom: '2.5rem',
                lineHeight: 1.6,
              }}
            >
              Join modern enterprises unifying CRM, sales orders, inventory, and automated finance on a single extensible platform.
            </p>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '1rem',
                flexWrap: 'wrap',
                marginBottom: '2rem',
              }}
            >
              <Link
                to="/onboarding/apps"
                className="pub-btn pub-btn-lg"
                style={{
                  backgroundColor: '#ffffff',
                  color: '#1e40af',
                  fontWeight: 700,
                  boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                }}
              >
                <span>Get Started Free</span>
                <ArrowRight size={18} />
              </Link>
              <Link
                to="/contact"
                className="pub-btn pub-btn-lg"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.1)',
                  color: '#ffffff',
                  border: '1px solid rgba(255, 255, 255, 0.3)',
                  backdropFilter: 'blur(8px)',
                }}
              >
                Schedule Demo
              </Link>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '1.5rem',
                fontSize: '0.85rem',
                color: '#cbd5e1',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <ShieldCheck size={16} color="#86efac" />
                <span>No Credit Card Required</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <ShieldCheck size={16} color="#86efac" />
                <span>Instant Organization Setup</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <ShieldCheck size={16} color="#86efac" />
                <span>14-Day Free Evaluation</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
