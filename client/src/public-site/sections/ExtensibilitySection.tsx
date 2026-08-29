import { Zap, FileCheck, Share2, Layers, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export const ExtensibilitySection: React.FC = () => {
  const extensions = [
    {
      title: 'GST & E-Way Bill Integration',
      category: 'Compliance Plugin',
      description: 'Auto-generate E-Way bills, E-Invoices with QR codes directly via Government GST portal APIs.',
      status: 'Coming Soon',
      icon: FileCheck,
      color: '#2563eb',
    },
    {
      title: 'WhatsApp Business Notifications',
      category: 'Communication Plugin',
      description: 'Trigger PDF dispatch, payment links, and dispatch notifications directly to client mobile phones.',
      status: 'Coming Soon',
      icon: Share2,
      color: '#16a34a',
    },
    {
      title: 'Payment Gateway Integration',
      category: 'Banking & Payments',
      description: 'Razorpay, PayU, and Stripe instant reconciliation for sales order advance deposits.',
      status: 'Coming Soon',
      icon: Zap,
      color: '#f59e0b',
    },
    {
      title: 'Custom Industry Packs',
      category: 'Domain Extensions',
      description: 'Plug in specialized data fields, custom tax calculation algorithms, and industry reports without forking.',
      status: 'Coming Soon',
      icon: Layers,
      color: '#8b5cf6',
    },
  ];

  return (
    <section className="pub-section pub-section-alt">
      <div className="pub-container">
        {/* Section Header */}
        <div className="pub-section-header">
          <div className="pub-badge-pill primary" style={{ marginBottom: '1rem' }}>
            Extensible Framework
          </div>
          <h2 className="pub-heading-2" style={{ marginBottom: '1rem' }}>
            Tailor and Extend the Core Without Modifying Platform Engine
          </h2>
          <p className="pub-lead-text">
            Build custom workflows, connect regional integrations, and extend domain logic through a modular plugin architecture.
          </p>
        </div>

        {/* Extensions Cards Grid */}
        <div className="pub-grid-2" style={{ maxWidth: '980px', margin: '0 auto 3rem auto' }}>
          {extensions.map((ext) => {
            const Icon = ext.icon;
            return (
              <div
                key={ext.title}
                className="pub-card"
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '1.25rem',
                }}
              >
                <div
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '10px',
                    backgroundColor: `${ext.color}15`,
                    color: ext.color,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Icon size={22} />
                </div>

                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--pub-text-light)', textTransform: 'uppercase' }}>
                      {ext.category}
                    </span>
                    <span className="pub-badge-pill warning" style={{ fontSize: '0.7rem', padding: '0.15rem 0.5rem' }}>
                      {ext.status}
                    </span>
                  </div>

                  <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--pub-text)', marginBottom: '0.5rem' }}>
                    {ext.title}
                  </h3>

                  <p style={{ fontSize: '0.85rem', color: 'var(--pub-text-muted)', lineHeight: 1.5 }}>
                    {ext.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <div style={{ textAlign: 'center' }}>
          <Link to="/resources" className="pub-btn pub-btn-secondary">
            <span>Learn About the Extension Framework</span>
            <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </section>
  );
};
