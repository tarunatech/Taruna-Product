/**
 * TarunaERP Navigation Registry Contracts
 */

export type NavigationSection = 'OPERATIONS' | 'FINANCE' | 'PEOPLE' | 'SYSTEM';

export interface NavigationChildItem {
  id: string;
  label: string;
  path: string;
  permission?: string;
  badge?: string;
  order?: number;
}

export interface NavigationItem {
  id: string;
  module: string;
  label: string;
  path: string;
  icon: string;
  permission?: string;
  order: number;
  section?: NavigationSection;
  children?: NavigationChildItem[];
}

export interface INavigationRegistry {
  register(item: NavigationItem): void;
  registerBatch(items: NavigationItem[]): void;
  getNavigationForUser(permissions: string[], activeModules?: string[]): NavigationItem[];
}
