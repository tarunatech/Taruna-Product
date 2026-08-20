/**
 * TarunaERP Extension & Plugin Framework Contracts
 */

import { ModuleManifest } from '../modules/manifest.types';

export type PluginLifecycleState = 'UNINSTALLED' | 'INSTALLED' | 'ACTIVE' | 'INACTIVE' | 'ERROR';

export interface ExtensionSlotDefinition {
  slotName: string;
  plugin: string;
  componentId: string;
  order?: number;
  properties?: Record<string, unknown>;
}

export interface IPluginLifecycle {
  install(organizationId: string): Promise<void>;
  activate(organizationId: string): Promise<void>;
  deactivate(organizationId: string): Promise<void>;
  uninstall(organizationId: string): Promise<void>;
}

export interface PluginManifest extends ModuleManifest {
  type: 'plugin' | 'industry-pack';
  extensionSlots?: ExtensionSlotDefinition[];
  lifecycle?: {
    hasInstallHook?: boolean;
    hasUninstallHook?: boolean;
  };
}
