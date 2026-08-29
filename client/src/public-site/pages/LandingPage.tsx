import React from 'react';
import { SeoHead } from '../components/SeoHead';
import { HeroSection } from '../sections/HeroSection';
import { ModuleOverview } from '../sections/ModuleOverview';
import { PlatformArchitecture } from '../sections/PlatformArchitecture';
import { BusinessWorkflow } from '../sections/BusinessWorkflow';
import { ApiFirstSection } from '../sections/ApiFirstSection';
import { ExtensibilitySection } from '../sections/ExtensibilitySection';
import { IndustrySolutions } from '../sections/IndustrySolutions';
import { AutomationSection } from '../sections/AutomationSection';
import { SecuritySection } from '../sections/SecuritySection';
import { WhyTarunaERP } from '../sections/WhyTarunaERP';
import { PricingSection } from '../sections/PricingSection';
import { FinalCTA } from '../sections/FinalCTA';

export const LandingPage: React.FC = () => {
  return (
    <>
      <SeoHead
        title="TarunaERP — One Business Platform. Every Process Connected."
        description="TarunaERP is a modular business platform for managing CRM, sales, inventory, purchasing, finance and business operations."
      />
      <HeroSection />
      <ModuleOverview />
      <PlatformArchitecture />
      <BusinessWorkflow />
      <ApiFirstSection />
      <ExtensibilitySection />
      <IndustrySolutions />
      <AutomationSection />
      <SecuritySection />
      <WhyTarunaERP />
      <PricingSection />
      <FinalCTA />
    </>
  );
};
