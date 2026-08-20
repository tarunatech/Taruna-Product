/**
 * TarunaERP Settings Engine Contracts
 */

export type SettingsScope = 'SYSTEM' | 'ORGANIZATION' | 'MODULE' | 'USER';

export type SettingValueType = 'string' | 'number' | 'boolean' | 'select' | 'json';

export interface SettingOption {
  label: string;
  value: string | number | boolean;
}

export interface SettingDefinition {
  key: string;
  module: string;
  type: SettingValueType;
  label: string;
  description?: string;
  defaultValue: unknown;
  options?: SettingOption[];
  scope?: SettingsScope;
  isPublic?: boolean;
}

export interface SettingRecord {
  id: string;
  organizationId?: string | null;
  scope: SettingsScope;
  module: string;
  key: string;
  value: unknown;
  userId?: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface ISettingsService {
  get<T = unknown>(key: string, organizationId?: string, userId?: string): Promise<T>;
  setOrganizationSetting(
    organizationId: string,
    module: string,
    key: string,
    value: unknown
  ): Promise<void>;
  setUserPreference(
    userId: string,
    organizationId: string,
    module: string,
    key: string,
    value: unknown
  ): Promise<void>;
  getModuleSettings(module: string, organizationId: string): Promise<Record<string, unknown>>;
}
