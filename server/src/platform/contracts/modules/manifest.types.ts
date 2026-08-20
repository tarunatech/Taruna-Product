/**
 * TarunaERP Module Manifest & Registry Contracts
 */

import { Router } from 'express';
import { PermissionDefinition } from '../rbac/rbac.types';
import { NavigationItem } from '../navigation/navigation.types';
import { SettingDefinition } from '../settings/settings.types';
import { IEventBus } from '../events/event.types';

export type ModuleType = 'core' | 'module' | 'plugin' | 'industry-pack';

export interface ModuleManifest {
  name: string;
  displayName: string;
  version: string;
  type: ModuleType;
  description: string;
  author: string;
  dependencies: string[];
  compatibility: {
    platformVersion: string;
    nodeVersion?: string;
  };
  permissions?: PermissionDefinition[];
  navigation?: NavigationItem[];
  settings?: SettingDefinition[];
  publishedEvents?: string[];
  subscribedEvents?: string[];
}

export interface ModuleExport {
  manifest: ModuleManifest;
  router: Router;
  initializeSubscribers?: (eventBus: IEventBus) => void;
}

export interface IModuleRegistry {
  register(module: ModuleExport): void;
  getModule(name: string): ModuleExport | undefined;
  listModules(): ModuleManifest[];
  isModuleActive(name: string, organizationId?: string): boolean;
}
