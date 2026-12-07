export type OnboardingModuleId =
  | 'website'
  | 'ecommerce'
  | 'platform-orgs'
  | 'platform-members'
  | 'platform-roles'
  | 'platform-settings'
  | 'crm'
  | 'sales'
  | 'purchase'
  | 'inventory'
  | 'hr';

export type OnboardingCategory =
  | 'Web & E-Commerce'
  | 'Platform & Administration'
  | 'Sales & CRM'
  | 'Purchase & Supply Chain'
  | 'Human Resources';

export interface BusinessInfo {
  firstName: string;
  lastName: string;
  companyName: string;
  businessEmail: string;
  phoneNumber: string;
  country: string;
  language: string;
  companySize: string;
  primaryInterest: string;
}

export type OnboardingModuleAvailability = 'live' | 'preview';

export interface OnboardingWorkspaceState {
  selectedModules: OnboardingModuleId[];
  businessInfo: BusinessInfo | null;
  initializedAt: string | null;
  createdOrganizationId?: string | null;
  ownerUserId?: string | null;
}
