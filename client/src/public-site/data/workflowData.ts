export interface WorkflowStep {
  stepNumber: number;
  title: string;
  module: string;
  description: string;
  icon: string;
  badge: string;
}

export const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    stepNumber: 1,
    title: 'Customer Inquiry',
    module: 'Inbound Channels',
    description: 'Leads arrive from web forms, WhatsApp, email, or direct contact.',
    icon: 'MessageSquare',
    badge: 'Capture',
  },
  {
    stepNumber: 2,
    title: 'Lead in CRM',
    module: 'CRM Module',
    description: 'Rep assigns lead, qualifies requirements, and logs interaction history.',
    icon: 'Users',
    badge: 'Qualify',
  },
  {
    stepNumber: 3,
    title: 'Quotation Generated',
    module: 'Sales Module',
    description: 'Dynamic price calculation and terms shared with customer in 1 click.',
    icon: 'FileText',
    badge: 'Quote',
  },
  {
    stepNumber: 4,
    title: 'Sales Order Confirmed',
    module: 'Sales Module',
    description: 'Customer accepts quotation; order is locked and fulfillment triggered.',
    icon: 'CheckCircle2',
    badge: 'Confirm',
  },
  {
    stepNumber: 5,
    title: 'Inventory & Purchase',
    module: 'Supply Chain',
    description: 'Real-time stock reservation or automated purchase requisition.',
    icon: 'Boxes',
    badge: 'Reserve',
  },
  {
    stepNumber: 6,
    title: 'Delivery & Dispatch',
    module: 'Logistics',
    description: 'Dispatch note created, barcode scanned, and tracking updated.',
    icon: 'Truck',
    badge: 'Dispatch',
  },
  {
    stepNumber: 7,
    title: 'Invoice Issued',
    module: 'Billing',
    description: 'GST-compliant invoice generated automatically from delivery note.',
    icon: 'Receipt',
    badge: 'Invoice',
  },
  {
    stepNumber: 8,
    title: 'Accounting Ledger',
    module: 'Finance',
    description: 'Journal entries posted, accounts receivable updated, tax filed.',
    icon: 'BarChart3',
    badge: 'Reconcile',
  },
];
