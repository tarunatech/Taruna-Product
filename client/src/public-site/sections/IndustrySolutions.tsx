import React from 'react';
import { INDUSTRIES_DATA } from '../data/industriesData';
import { LucideIcon, Factory, Truck, Store, Globe2, Briefcase, HardHat, Check } from 'lucide-react';
import { Link } from 'react-router-dom';

const iconMap: Record<string, LucideIcon> = {
  Factory,
  Truck,
  Store,
  Globe2,
  Briefcase,
  HardHat,
};

export const IndustrySolutions: React.FC = () => {
  return (
    <section id="industries" className="pub-section">
      <div className="pub-container">
        {/* Header */}
        <div className="pub-section-header">
          <div className="pub-badge-pill primary" style={{ marginBottom: '1rem' }}>
            Industry-Specific Solutions
          </div>
          <h2 className="pub-heading-2" style={{ marginBottom: '1rem' }}>
            Purpose-Built Workflows for Key Economic Sectors
          </h2>
          <p className="pub-lead-text">
            Every vertical has unique operational demands. TarunaERP provides domain-aligned configurations out of the box.
          </p>
        </div>

        {/* Industry Cards Grid */}
        <div className="pub-grid-3">
          {INDUSTRIES_DATA.map((ind) => {
            const Icon = iconMap[ind.icon] || Factory;

            return (
              <div
                key={ind.id}
                className="pub-card"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
                    <div
                      style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '10px',
                        backgroundColor: '#eff6ff',
                        color: '#2563eb',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Icon size={22} />
                    </div>
                    <span className="pub-badge-pill warning" style={{ fontSize: '0.7rem', padding: '0.15rem 0.5rem' }}>
                      Roadmap
                    </span>
                  </div>

                  <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--pub-text)', marginBottom: '0.25rem' }}>
                    {ind.name}
                  </h3>
                  <p style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--pub-primary)', marginBottom: '0.85rem' }}>
                    {ind.tagline}
                  </p>

                  <p style={{ fontSize: '0.85rem', color: 'var(--pub-text-muted)', marginBottom: '1.25rem', lineHeight: 1.5 }}>
                    {ind.description}
                  </p>

                  <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 1rem 0', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                    {ind.highlights.map((hl) => (
                      <li key={hl} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', color: 'var(--pub-text)' }}>
                        <div style={{ width: '14px', height: '14px', borderRadius: '50%', backgroundColor: '#f0fdf4', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <Check size={10} color="#16a34a" strokeWidth={3} />
                        </div>
                        <span>{hl}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div style={{ borderTop: '1px solid var(--pub-border)', paddingTop: '0.85rem', marginTop: '1rem' }}>
                  <Link to="/industries" style={{ fontSize: '0.825rem', fontWeight: 600, color: 'var(--pub-primary)', textDecoration: 'none' }}>
                    View Industry Blueprint →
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
