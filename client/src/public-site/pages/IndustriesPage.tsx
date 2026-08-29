import React from 'react';
import { SeoHead } from '../components/SeoHead';
import { IndustrySolutions } from '../sections/IndustrySolutions';
import { WhyTarunaERP } from '../sections/WhyTarunaERP';
import { FinalCTA } from '../sections/FinalCTA';

export const IndustriesPage: React.FC = () => {
  return (
    <>
      <SeoHead
        title="Industry Solutions — TarunaERP"
        description="Tailored ERP workflows for Manufacturing, Wholesale Distribution, Retail, Trading, Professional Services, and Construction."
      />

      {/* Hero */}
      <section className="pub-section" style={{ paddingTop: '5rem', paddingBottom: '3.5rem', textAlign: 'center' }}>
        <div className="pub-container" style={{ maxWidth: '840px' }}>
          <div className="pub-badge-pill primary" style={{ marginBottom: '1rem' }}>
            Vertical Blueprints
          </div>
          <h1 className="pub-heading-1" style={{ marginBottom: '1.25rem' }}>
            Built for the Real-World Complexity of Your Industry
          </h1>
          <p className="pub-lead-text">
            Discover how TarunaERP adapts to the specific compliance, supply chain, and accounting requirements of diverse industry sectors.
          </p>
        </div>
      </section>

      <IndustrySolutions />
      <WhyTarunaERP />
      <FinalCTA />
    </>
  );
};
