import React from 'react';
import { PRICING_PLANS } from '../data/pricingData';
import { Check, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export const PricingSection: React.FC = () => {
  return (
    <section id="pricing" className="pub-section">
      <div className="pub-container">
        {/* Header */}
        <div className="pub-section-header">
          <div className="pub-badge-pill primary" style={{ marginBottom: '1rem' }}>
            Transparent Plans
          </div>
          <h2 className="pub-heading-2" style={{ marginBottom: '1rem' }}>
            Predictable Scaling for Every Stage of Business
          </h2>
          <p className="pub-lead-text">
            Start small with core sales operations and expand to our full enterprise suite as your team and customer base expand.
          </p>
        </div>

        {/* Pricing Cards Grid */}
        <div className="pub-grid-4" style={{ alignItems: 'stretch' }}>
          {PRICING_PLANS.map((plan) => {
            return (
              <div
                key={plan.id}
                className="pub-card"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  position: 'relative',
                  border: plan.isPopular ? '2px solid var(--pub-primary)' : '1px solid var(--pub-border)',
                  boxShadow: plan.isPopular ? 'var(--pub-shadow-highlight)' : 'var(--pub-shadow-sm)',
                }}
              >
                {/* Popular Badge */}
                {plan.badge && (
                  <div
                    style={{
                      position: 'absolute',
                      top: '-12px',
                      left: '50%',
                      transform: 'translateX(-50%)',
                      backgroundColor: plan.isPopular ? 'var(--pub-primary)' : '#0f172a',
                      color: '#ffffff',
                      fontSize: '0.725rem',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      padding: '0.25rem 0.75rem',
                      borderRadius: '9999px',
                      letterSpacing: '0.05em',
                      boxShadow: '0 2px 6px rgba(0,0,0,0.15)',
                    }}
                  >
                    {plan.badge}
                  </div>
                )}

                <div>
                  <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--pub-text)', marginBottom: '0.35rem' }}>
                    {plan.name}
                  </h3>
                  <p style={{ fontSize: '0.825rem', color: 'var(--pub-text-muted)', marginBottom: '1.25rem', minHeight: '40px' }}>
                    {plan.description}
                  </p>

                  {/* Price Tag */}
                  <div style={{ marginBottom: '1.5rem', paddingBottom: '1.25rem', borderBottom: '1px solid var(--pub-border)' }}>
                    <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--pub-text)' }}>
                      {plan.priceNote}
                    </div>
                    <span style={{ fontSize: '0.75rem', color: 'var(--pub-text-light)' }}>
                      {plan.pricePeriod}
                    </span>
                  </div>

                  {/* Feature Checklist */}
                  <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 2rem 0', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                    {plan.features.map((feat) => (
                      <li key={feat} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.825rem', color: 'var(--pub-text)' }}>
                        <div style={{ width: '16px', height: '16px', borderRadius: '50%', backgroundColor: '#f0fdf4', display: 'flex', alignItems: 'center', justifyContent: 'center', marginTop: '2px', flexShrink: 0 }}>
                          <Check size={11} color="#16a34a" strokeWidth={3} />
                        </div>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <Link
                    to={plan.ctaLink}
                    className={`pub-btn ${plan.isPopular ? 'pub-btn-primary' : 'pub-btn-secondary'}`}
                    style={{ width: '100%' }}
                  >
                    <span>{plan.ctaText}</span>
                    <ArrowRight size={16} />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
