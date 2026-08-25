import React from 'react';
import { Link } from 'react-router-dom';
import { Globe, Smartphone, ShoppingBag, MessageCircle, Terminal, ArrowRight, Check } from 'lucide-react';

export const ApiFirstSection: React.FC = () => {
  const integrations = [
    { title: 'Web Application', icon: Globe, desc: 'Responsive React desktop & tablet ERP shell', color: '#2563eb' },
    { title: 'Mobile Field Apps', icon: Smartphone, desc: 'Native iOS & Android apps for sales reps and drivers', color: '#10b981' },
    { title: 'E-commerce Platforms', icon: ShoppingBag, desc: 'Bidirectional sync with Shopify, WooCommerce, Amazon', color: '#f59e0b' },
    { title: 'WhatsApp Business API', icon: MessageCircle, desc: 'Instant quotation PDFs, payment links & order updates', color: '#22c55e' },
    { title: 'Custom Applications', icon: Terminal, desc: 'Headless REST API access for proprietary legacy software', color: '#8b5cf6' },
  ];

  return (
    <section className="pub-section">
      <div className="pub-container">
        <div className="pub-grid-2" style={{ alignItems: 'center', gap: '3.5rem' }}>
          {/* Left Column - Marketing Copy */}
          <div>
            <div className="pub-badge-pill primary" style={{ marginBottom: '1rem' }}>
              Developer-First & API-Driven
            </div>
            <h2 className="pub-heading-2" style={{ marginBottom: '1.25rem' }}>
              Connect Any Channel with Standard REST & Event Webhooks
            </h2>
            <p className="pub-lead-text" style={{ marginBottom: '1.5rem' }}>
              Every capability in TarunaERP is exposed via clean REST endpoints and real-time event webhooks. Build custom portals, integrate third-party logistics, or connect your customer-facing apps effortlessly.
            </p>

            <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 2rem 0', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {[
                'Standard JSON envelopes ({ success, data, meta }) across all endpoints',
                'Header-scoped multi-tenancy (x-organization-id)',
                'Idempotent webhook delivery with retry guarantees',
                'Comprehensive OpenAPI / Swagger specification',
              ].map((item) => (
                <li key={item} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', fontSize: '0.9rem', color: 'var(--pub-text)' }}>
                  <div style={{ width: '18px', height: '18px', borderRadius: '50%', backgroundColor: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', marginTop: '2px', flexShrink: 0 }}>
                    <Check size={12} color="#2563eb" strokeWidth={3} />
                  </div>
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <Link to="/resources" className="pub-btn pub-btn-primary">
              <span>Explore Developer Platform</span>
              <ArrowRight size={16} />
            </Link>
          </div>

          {/* Right Column - Code Mockup & Connected Channels */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {/* Terminal API Snippet */}
            <div
              style={{
                backgroundColor: '#0f172a',
                borderRadius: '12px',
                padding: '1.5rem',
                color: '#e2e8f0',
                fontFamily: 'monospace',
                fontSize: '0.825rem',
                boxShadow: 'var(--pub-shadow-lg)',
                border: '1px solid #334155',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '0.75rem', borderBottom: '1px solid #334155', marginBottom: '1rem' }}>
                <span style={{ color: '#94a3b8' }}>POST /api/v1/sales/orders</span>
                <span style={{ color: '#10b981', fontSize: '0.75rem', backgroundColor: '#1e293b', padding: '0.2rem 0.5rem', borderRadius: '4px' }}>
                  201 CREATED
                </span>
              </div>
              <pre style={{ margin: 0, overflowX: 'auto', lineHeight: 1.5, color: '#93c5fd' }}>
{`// Header: X-Organization-ID: org_7a8b9c
{
  "customerId": "cust_4402",
  "items": [
    { "sku": "RAW-ALUM-6061", "quantity": 100, "unitPrice": 450 }
  ],
  "paymentTerms": "NET_30"
}`}
              </pre>
            </div>

            {/* Connected Channel Badges */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem' }}>
              {integrations.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    style={{
                      backgroundColor: '#ffffff',
                      border: '1px solid var(--pub-border)',
                      borderRadius: '10px',
                      padding: '0.85rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.75rem',
                      boxShadow: 'var(--pub-shadow-sm)',
                    }}
                  >
                    <div
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '8px',
                        backgroundColor: `${item.color}15`,
                        color: item.color,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <Icon size={16} />
                    </div>
                    <div>
                      <div style={{ fontSize: '0.825rem', fontWeight: 600, color: 'var(--pub-text)' }}>{item.title}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
