export interface ModuleItem {
  id: string;
  name: string;
  category: string;
  description: string;
  status: 'available' | 'coming-soon';
  icon: string;
  features: string[];
  color: string;
}

export const MODULES_DATA: ModuleItem[] = [
  {
    id: 'crm',
    name: 'Customer Relationship Management',
    category: 'Sales & Growth',
    description: 'Track leads, manage multi-stage pipelines, schedule customer touchpoints, and streamline deal conversion.',
    status: 'coming-soon',
    icon: 'Users',
    features: ['Lead Scoring & Assignment', 'Opportunity Pipelines', 'Activity Timeline', 'Customer 360 View'],
    color: '#3B82F6',
  },
  {
    id: 'sales',
    name: 'Sales & Order Management',
    category: 'Revenue Operations',
    description: 'Generate quotations, convert to sales orders, enforce pricing policies, and trigger instant fulfillment.',
    status: 'available',
    icon: 'TrendingUp',
    features: ['Instant Quote Conversion', 'Custom Price Lists', 'Multi-currency Support', 'Delivery Tracking'],
    color: '#10B981',
  },
  {
    id: 'inventory',
    name: 'Inventory & Warehousing',
    category: 'Supply Chain',
    description: 'Real-time stock valuation across multi-location warehouses with automated reorder levels and batch tracking.',
    status: 'coming-soon',
    icon: 'Package',
    features: ['Multi-Warehouse Control', 'Batch & Serial Tracking', 'Auto Reorder Triggers', 'Stock Valuation (FIFO/WAC)'],
    color: '#F59E0B',
  },
  {
    id: 'purchase',
    name: 'Procurement & Vendor Management',
    category: 'Supply Chain',
    description: 'Manage supplier quotes, purchase orders, goods receipts, vendor ratings, and matching debit notes.',
    status: 'coming-soon',
    icon: 'ShoppingCart',
    features: ['Purchase Requisitions', 'Vendor Scorecards', '3-Way Invoice Matching', 'Approval Workflows'],
    color: '#8B5CF6',
  },
  {
    id: 'accounting',
    name: 'Finance & Core Accounting',
    category: 'Financial Operations',
    description: 'Automated double-entry bookkeeping, GST/tax calculation, bank reconciliations, and real-time P&L reporting.',
    status: 'coming-soon',
    icon: 'DollarSign',
    features: ['General Ledger & Journals', 'Automated GST Compliance', 'Bank Feed Reconciliation', 'Financial Statements'],
    color: '#EC4899',
  },
  {
    id: 'hr',
    name: 'HR & Payroll Operations',
    category: 'People & Operations',
    description: 'Employee lifecycle management, biometric attendance sync, automated salary structures, and leave workflows.',
    status: 'coming-soon',
    icon: 'Briefcase',
    features: ['Employee Master Directory', 'Attendance & Leave Sync', 'One-Click Payroll', 'Tax Deductions (TDS/PF/ESI)'],
    color: '#06B6D4',
  },
];
