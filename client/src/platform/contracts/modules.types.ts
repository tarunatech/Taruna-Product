/**
 * Frontend Module Foundation Contracts
 */

import { NavigationItem } from './index';

export type ModuleLifecycleState =
  | 'REGISTERED'
  | 'INITIALIZING'
  | 'READY'
  | 'FAILED'
  | 'SHUTTING_DOWN'
  | 'STOPPED';

export interface FrontendModuleRoute {
  path: string;
  permission?: string;
}

export interface FrontendModuleDescriptor {
  id: string;
  name: string;
  version: string;
  description?: string;
  navigation?: NavigationItem[];
  permissions?: string[];
  routes?: FrontendModuleRoute[];
}

export interface FrontendModuleStatus {
  id: string;
  name: string;
  version: string;
  description?: string;
  status: ModuleLifecycleState;
  dependencies: string[];
  permissionsCount: number;
  error?: string;
}
