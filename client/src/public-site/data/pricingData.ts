export interface PricingPlan {
  id: string;
  name: string;
  badge?: string;
  description: string;
  priceNote: string;
  pricePeriod: string;
  features: string[];
  ctaText: string;
  ctaLink: string;
  isPopular?: boolean;
}

export const PRICING_PLANS: PricingPlan[] = [
  {
    id: 'starter',
    name: 'Starter',
    description: 'Perfect for small businesses digitizing core sales and inventory workflows.',
    priceNote: 'Coming Soon',
    pricePeriod: 'per user / month',
    features: [
      'Up to 5 team members',
      'Sales & Quotation Management',
      'Basic Inventory Tracking',
      'Standard Invoicing & PDF generation',
      'Email & Community Support',
    ],
    ctaText: 'Start Free Trial',
    ctaLink: '/register',
  },
  {
    id: 'growth',
    name: 'Growth',
    badge: 'Most Popular',
    description: 'Designed for scaling operations needing complete CRM, purchasing, and finance sync.',
    priceNote: 'Coming Soon',
    pricePeriod: 'per user / month',
    features: [
      'Up to 25 team members',
      'Everything in Starter +',
      'Full CRM & Lead Pipeline',
      'Purchase Orders & 3-Way Matching',
      'Multi-Warehouse Inventory Control',
      'Custom Role & Permission Matrix',
      'Priority Email & Chat Support',
    ],
    ctaText: 'Get Started',
    ctaLink: '/register',
    isPopular: true,
  },
  {
    id: 'business',
    name: 'Business',
    description: 'For growing enterprises requiring advanced automation, HR, and API integrations.',
    priceNote: 'Coming Soon',
    pricePeriod: 'per user / month',
    features: [
      'Up to 100 team members',
      'Everything in Growth +',
      'Automated Workflow Triggers',
      'HR & Biometric Payroll Integration',
      'Developer Webhooks & REST API Access',
      'Audit Trail & Immutable Activity Log',
      'Dedicated Account Specialist',
    ],
    ctaText: 'Talk to Sales',
    ctaLink: '/contact',
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    badge: 'Tailored Scale',
    description: 'Custom deployments with dedicated cloud infrastructure, SLA guarantees, and migration support.',
    priceNote: 'Custom Quote',
    pricePeriod: 'annual agreement',
    features: [
      'Unlimited users & organizations',
      'Everything in Business +',
      'Single Sign-On (SAML / SSO)',
      'Custom Extension & Plugin Development',
      'Isolated Tenant Infrastructure',
      '99.99% Uptime SLA Agreement',
      '24/7 Dedicated Support & Onsite Training',
    ],
    ctaText: 'Contact Enterprise Sales',
    ctaLink: '/contact',
  },
];
