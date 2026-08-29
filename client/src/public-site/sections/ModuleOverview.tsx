import React from 'react';
import { MODULES_DATA, ModuleItem } from '../data/modulesData';
import { LucideIcon, Users, TrendingUp, Package, ShoppingCart, DollarSign, Briefcase, Check, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

const iconMap: Record<string, LucideIcon> = {
  Users,
  TrendingUp,
  Package,
  ShoppingCart,
  DollarSign,
  Briefcase,
};

export const ModuleOverview: React.FC = () => {
  return (
    <section id="modules" className="pub-section pub-section-alt">
      <div className="pub-container">
        {/* Section Header */}
        <div className="pub-section-header">
          <div className="pub-badge-pill primary" style={{ marginBottom: '1rem' }}>
            Modular Domain Architecture
          </div>
          <h2 className="pub-heading-2" style={{ marginBottom: '1rem' }}>
            Complete ERP Modules for Every Business Function
          </h2>
          <p className="pub-lead-text">
            Activate modules as you grow. Each module operates with dedicated domain isolation while synchronizing seamlessly across the core event bus.
          </p>
        </div>

        {/* Module Cards Grid */}
        <div className="pub-grid-3">
          {MODULES_DATA.map((module: ModuleItem) => {
            const IconComponent = iconMap[module.icon] || Package;
            const isAvailable = module.status === 'available';

            return (
              <div
                key={module.id}
                className="pub-card"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  position: 'relative',
                }}
              >
                <div>
                  {/* Top Icon and Status Badge */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: '1.25rem',
                    }}
                  >
                    <div
                      style={{
                        width: '48px',
                        height: '48px',
                        borderRadius: '12px',
                        backgroundColor: `${module.color}15`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: module.color,
                      }}
                    >
                      <IconComponent size={24} color={module.color} />
                    </div>

                    <span
                      className={`pub-badge-pill ${isAvailable ? 'success' : 'warning'}`}
                    >
                      {isAvailable ? 'Explore' : 'Coming Soon'}
                    </span>
                  </div>

                  <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--pub-text-light)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    {module.category}
                  </span>
                  <h3 className="pub-heading-3" style={{ marginTop: '0.25rem', marginBottom: '0.75rem' }}>
                    {module.name}
                  </h3>

                  <p style={{ fontSize: '0.9rem', color: 'var(--pub-text-muted)', marginBottom: '1.25rem', lineHeight: 1.5 }}>
                    {module.description}
                  </p>

                  {/* Feature Bullets */}
                  <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 1.5rem 0', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {module.features.map((feat) => (
                      <li key={feat} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.825rem', color: 'var(--pub-text)' }}>
                        <div style={{ width: '16px', height: '16px', borderRadius: '50%', backgroundColor: '#f0fdf4', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <Check size={11} color="#16a34a" strokeWidth={3} />
                        </div>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Footer Action */}
                <div style={{ borderTop: '1px solid var(--pub-border)', paddingTop: '1rem', marginTop: 'auto' }}>
                  {isAvailable ? (
                    <Link
                      to="/solutions"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        fontSize: '0.875rem',
                        fontWeight: 600,
                        color: 'var(--pub-primary)',
                      }}
                    >
                      <span>Explore Sales Capabilities</span>
                      <ArrowRight size={14} />
                    </Link>
                  ) : (
                    <span style={{ fontSize: '0.8125rem', color: 'var(--pub-text-light)', fontStyle: 'italic' }}>
                      In Roadmap Pipeline
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
