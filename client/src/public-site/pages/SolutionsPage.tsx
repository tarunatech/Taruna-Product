import React from 'react';
import { SeoHead } from '../components/SeoHead';
import { ModuleOverview } from '../sections/ModuleOverview';
import { BusinessWorkflow } from '../sections/BusinessWorkflow';
import { FinalCTA } from '../sections/FinalCTA';

export const SolutionsPage: React.FC = () => {
  return (
    <>
      <SeoHead
        title="Solutions & Business Modules — TarunaERP"
        description="Comprehensive business solutions for CRM, sales orders, inventory, procurement, accounting, and HR operations."
      />

      {/* Hero */}
      <section className="pub-section" style={{ paddingTop: '5rem', paddingBottom: '3.5rem', textAlign: 'center' }}>
        <div className="pub-container" style={{ maxWidth: '840px' }}>
          <div className="pub-badge-pill primary" style={{ marginBottom: '1rem' }}>
            Domain Solutions
          </div>
          <h1 className="pub-heading-1" style={{ marginBottom: '1.25rem' }}>
            End-to-End Business Solutions for High-Growth Companies
          </h1>
          <p className="pub-lead-text">
            Unify your operations with purpose-built domain modules designed to eliminate fragmented spreadsheets and manual data entry.
          </p>
        </div>
      </section>

      <ModuleOverview />
      <BusinessWorkflow />
      <FinalCTA />
    </>
  );
};
