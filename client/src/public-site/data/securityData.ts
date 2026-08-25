export interface SecurityFeature {
  id: string;
  title: string;
  description: string;
  icon: string;
  verificationBadge: string;
}

export const SECURITY_FEATURES: SecurityFeature[] = [
  {
    id: 'auth',
    title: 'Secure Authentication & In-Memory Tokens',
    description: 'Stateless JWT authentication paired with secure HttpOnly refresh cookies and in-memory access tokens, eliminating client-side XSS vulnerability.',
    icon: 'ShieldCheck',
    verificationBadge: 'Implemented',
  },
  {
    id: 'rbac',
    title: 'Granular Role-Based Access Control (RBAC)',
    description: 'System roles and custom organizational roles governed by fine-grained permissions down to individual actions (<module>.<resource>.<action>).',
    icon: 'Lock',
    verificationBadge: 'Implemented',
  },
  {
    id: 'isolation',
    title: 'Tenant Organization Isolation',
    description: 'Strict logical database row filtering enforcing organization boundaries on every query with zero possibility of cross-tenant data leakage.',
    icon: 'Building2',
    verificationBadge: 'Implemented',
  },
  {
    id: 'permission-catalog',
    title: 'Permission Management Catalog',
    description: 'Dynamic permission registration allowing modules to register capabilities at runtime and validate actions declaratively via middleware.',
    icon: 'KeyRound',
    verificationBadge: 'Implemented',
  },
  {
    id: 'audit',
    title: 'Immutable Audit Logging',
    description: 'Every critical state mutation, privilege change, and transaction is timestamped and recorded in an append-only audit trail.',
    icon: 'FileSpreadsheet',
    verificationBadge: 'Implemented',
  },
  {
    id: 'session',
    title: 'Multi-Device Session Management',
    description: 'Active session tracking with instant revoke capability across individual devices or all authorized sessions simultaneously.',
    icon: 'Laptop',
    verificationBadge: 'Implemented',
  },
];
