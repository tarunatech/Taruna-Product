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

export interface OnboardingWorkspaceState {
  selectedModules: OnboardingModuleId[];
  businessInfo: BusinessInfo | null;
  initializedAt: string | null;
}
