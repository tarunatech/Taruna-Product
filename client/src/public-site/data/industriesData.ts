export interface IndustryItem {
  id: string;
  name: string;
  tagline: string;
  description: string;
  icon: string;
  highlights: string[];
  status: 'available' | 'coming-soon';
}

export const INDUSTRIES_DATA: IndustryItem[] = [
  {
    id: 'manufacturing',
    name: 'Discrete & Process Manufacturing',
    tagline: 'BOM, Work Orders & Shop Floor Tracking',
    description: 'Control raw material consumption, multi-level Bills of Materials (BOM), work center operations, and job-order scheduling.',
    icon: 'Factory',
    highlights: ['Multi-Level BOM', 'Work Center Capacity', 'Scrap & Waste Tracking', 'Machine Downtime Logs'],
    status: 'coming-soon',
  },
  {
    id: 'distribution',
    name: 'Wholesale & Distribution',
    tagline: 'Multi-Warehouse & Fleet Logistics',
    description: 'Optimize high-velocity order fulfillment, automated minimum order thresholds, route planning, and vendor drop-shipping.',
    icon: 'Truck',
    highlights: ['Multi-Warehouse Fulfillment', 'Cross-Docking', 'Credit Limit Safeguards', 'Dispatch Routing'],
    status: 'coming-soon',
  },
  {
    id: 'retail',
    name: 'Retail & Multi-Store Operations',
    tagline: 'Omnichannel Stock & Point of Sale',
    description: 'Centralized product catalogue, barcode scanning, cashier shift reports, and unified customer loyalty programs across retail outlets.',
    icon: 'Store',
    highlights: ['Omnichannel Catalog', 'POS Shift Reconciliation', 'Loyalty Points System', 'Returns & Exchanges'],
    status: 'coming-soon',
  },
  {
    id: 'trading',
    name: 'Import / Export & Trading',
    tagline: 'Foreign Exchange & Container Freight',
    description: 'Track landed cost calculations, customs duties, international currency fluctuations, and sea/air freight documentation.',
    icon: 'Globe2',
    highlights: ['Landed Cost Valuation', 'Multi-Currency Settlement', 'Bill of Lading Tracking', 'Customs Duty Mapping'],
    status: 'coming-soon',
  },
  {
    id: 'services',
    name: 'Professional & Technical Services',
    tagline: 'Project Billing & Resource Timesheets',
    description: 'Track billable consultant hours, milestone-based invoicing, resource utilization rates, and project profitability.',
    icon: 'Briefcase',
    highlights: ['Timesheet Approvals', 'Milestone Invoicing', 'Expense Reimbursements', 'Resource Utilization'],
    status: 'coming-soon',
  },
  {
    id: 'construction',
    name: 'Engineering & Construction',
    tagline: 'Site Inventories & Contractor Drawdowns',
    description: 'Track site-level material inward, equipment rentals, subcontractor progress billings, and site compliance certifications.',
    icon: 'HardHat',
    highlights: ['Site Inventory Transfer', 'Subcontractor RA Bills', 'Equipment Asset Tracking', 'Project Cost Variances'],
    status: 'coming-soon',
  },
];
