export interface NavLinkItem {
  label: string;
  path: string;
}

export const MAIN_NAV_LINKS: NavLinkItem[] = [
  { label: 'Platform', path: '/platform' },
  { label: 'Solutions', path: '/solutions' },
  { label: 'Industries', path: '/industries' },
  { label: 'Pricing', path: '/pricing' },
  { label: 'Resources', path: '/resources' },
];

export interface FooterColumn {
  title: string;
  links: NavLinkItem[];
}

export const FOOTER_COLUMNS: FooterColumn[] = [
  {
    title: 'Platform',
    links: [
      { label: 'Platform Overview', path: '/platform' },
      { label: 'Core Architecture', path: '/platform#architecture' },
      { label: 'Module Catalog', path: '/platform#modules' },
      { label: 'Security & Compliance', path: '/platform#security' },
    ],
  },
  {
    title: 'Solutions',
    links: [
      { label: 'CRM & Pipeline', path: '/solutions#crm' },
      { label: 'Sales & Orders', path: '/solutions#sales' },
      { label: 'Inventory & Stock', path: '/solutions#inventory' },
      { label: 'Finance & GST', path: '/solutions#finance' },
    ],
  },
  {
    title: 'Industries',
    links: [
      { label: 'Manufacturing', path: '/industries#manufacturing' },
      { label: 'Distribution', path: '/industries#distribution' },
      { label: 'Retail & POS', path: '/industries#retail' },
      { label: 'Trading & Freight', path: '/industries#trading' },
    ],
  },
  {
    title: 'Developers',
    links: [
      { label: 'API Reference', path: '/resources#api' },
      { label: 'Extension Framework', path: '/resources#extensions' },
      { label: 'Developer Guide', path: '/resources#guide' },
      { label: 'Event Bus Webhooks', path: '/resources#webhooks' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'About Us', path: '/contact' },
      { label: 'Contact Sales', path: '/contact' },
      { label: 'Customer Stories', path: '/resources' },
      { label: 'Pricing Plans', path: '/pricing' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { label: 'Privacy Policy', path: '/resources#privacy' },
      { label: 'Terms of Service', path: '/resources#terms' },
      { label: 'Security Policy', path: '/resources#security' },
      { label: 'Cookie Settings', path: '/resources#cookies' },
    ],
  },
];
