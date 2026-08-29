import React from 'react';
import { SeoHead } from '../components/SeoHead';
import { PricingSection } from '../sections/PricingSection';
import { FinalCTA } from '../sections/FinalCTA';
import { HelpCircle } from 'lucide-react';

export const PricingPage: React.FC = () => {
  const faqs = [
    {
      q: 'Can I start with just one module and add more later?',
      a: 'Yes. TarunaERP is designed to be completely modular. You can start with Sales & CRM and activate Inventory, Purchase, or Accounting as your operations expand.',
    },
    {
      q: 'Is there a free trial available?',
      a: 'Yes, we offer a 14-day free evaluation with full access to all available modules so you can test real workflows with your team.',
    },
    {
      q: 'How is tenant data kept secure and isolated?',
      a: 'Every database query and API call is scoped strictly by organization ID at the middleware and ORM levels. Your business data is completely isolated from other organizations.',
    },
    {
      q: 'Do you provide onboarding and data migration support?',
      a: 'Yes, our Growth, Business, and Enterprise plans include guided onboarding, template-based data imports (customers, items, opening balances), and admin training.',
    },
  ];

  return (
    <>
      <SeoHead
        title="Pricing Plans & Packages — TarunaERP"
        description="Simple, transparent pricing for growing businesses and modern enterprises. Choose the right plan for your team."
      />

      {/* Hero */}
      <section className="pub-section" style={{ paddingTop: '5rem', paddingBottom: '3rem', textAlign: 'center' }}>
        <div className="pub-container" style={{ maxWidth: '840px' }}>
          <div className="pub-badge-pill primary" style={{ marginBottom: '1rem' }}>
            Flexible Scaling
          </div>
          <h1 className="pub-heading-1" style={{ marginBottom: '1.25rem' }}>
            Simple, Transparent Pricing for Every Business Scale
          </h1>
          <p className="pub-lead-text">
            Choose a plan that fits your current operational needs. Upgrade anytime with instant module activation.
          </p>
        </div>
      </section>

      <PricingSection />

      {/* FAQ Section */}
      <section className="pub-section pub-section-alt" style={{ paddingTop: '4rem', paddingBottom: '4rem' }}>
        <div className="pub-container" style={{ maxWidth: '840px' }}>
          <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
            <h2 className="pub-heading-2" style={{ marginBottom: '0.5rem' }}>
              Frequently Asked Questions
            </h2>
            <p style={{ color: 'var(--pub-text-muted)' }}>
              Everything you need to know about getting started with TarunaERP
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {faqs.map((faq) => (
              <div key={faq.q} className="pub-card" style={{ padding: '1.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                  <HelpCircle size={20} color="var(--pub-primary)" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <h4 style={{ fontSize: '1.05rem', fontWeight: 600, color: 'var(--pub-text)', marginBottom: '0.4rem' }}>
                      {faq.q}
                    </h4>
                    <p style={{ fontSize: '0.9rem', color: 'var(--pub-text-muted)', lineHeight: 1.6 }}>
                      {faq.a}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <FinalCTA />
    </>
  );
};
