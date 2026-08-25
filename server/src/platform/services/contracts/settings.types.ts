/**
 * Platform Organization Settings Engine Contracts
 */

export interface ISettingsService {
  /**
   * Retrieves a setting value for an organization, falling back to defaultValue if unset.
   */
  get<T = unknown>(organizationId: string, key: string, defaultValue?: T): Promise<T>;

  /**
   * Sets or updates an organization-scoped setting.
   */
  set(
    organizationId: string,
    module: string,
    key: string,
    value: unknown
  ): Promise<void>;

  /**
   * Retrieves all settings belonging to a module for an organization.
   */
  getModuleSettings(organizationId: string, module: string): Promise<Record<string, unknown>>;

  /**
   * Retrieves all settings for an organization as a flattened key/value dictionary.
   */
  getAll(organizationId: string): Promise<Record<string, unknown>>;

  /**
   * Deletes a setting.
   */
  delete(organizationId: string, module: string, key: string): Promise<boolean>;
}
