/**
 * Platform Module Contracts & Interfaces
 */

import { Router } from 'express';
import { PermissionDefinition } from '../../contracts/rbac/rbac.types';
import { IEventBus } from '../../events/contracts/event.types';
import { PlatformServices } from '../../services/contracts/platformServices.types';
import { logger } from '../../../common/utils/logger';
import { db } from '../../../database/db';
import { config } from '../../../config';

export type ModuleLifecycleState =
  | 'REGISTERED'
  | 'INITIALIZING'
  | 'READY'
  | 'FAILED'
  | 'SHUTTING_DOWN'
  | 'STOPPED';

export interface ModuleRouteContext {
  /**
   * Dedicated Express router mounted for this module
   */
  router: Router;

  /**
   * The base route path allocated for this module, e.g. "/api/v1/crm"
   */
  prefix: string;
}

export interface ModuleContext {
  /**
   * Platform structured logger instance
   */
  logger: typeof logger;

  /**
   * Platform PostgreSQL Drizzle ORM instance
   */
  database: typeof db;

  /**
   * Platform Permission Registry for RBAC catalog registration
   */
  permissionRegistry: {
    register: (defs: PermissionDefinition[]) => void;
    getRegistered: () => PermissionDefinition[];
    has: (key: string) => boolean;
  };

  /**
   * Platform centralized configuration
   */
  config: typeof config;

  /**
   * Reference to Module Registry for status querying and module inspection
   */
  moduleRegistry: IModuleRegistry;

  /**
   * Platform In-Process Event Bus for decoupled domain messaging
   */
  eventBus: IEventBus;

  /**
   * Reusable Platform Services Container (Audit, Sequence, Settings, Notifications, Attachments, Activities)
   */
  services: PlatformServices;
}

export interface PlatformModule {
  /**
   * Unique, stable, lowercase machine-readable module identifier (e.g. "crm", "sales", "inventory")
   */
  id: string;

  /**
   * Human-readable module name (e.g. "Customer Relationship Management")
   */
  name: string;

  /**
   * Module semantic version (e.g. "1.0.0")
   */
  version: string;

  /**
   * Brief summary of module functionality
   */
  description?: string;

  /**
   * IDs of platform modules that must be registered and initialized before this module
   */
  dependencies?: string[];

  /**
   * Granular RBAC permission definitions contributed by this module
   */
  permissions?: PermissionDefinition[];

  /**
   * Module initialization hook. Invoked in topological dependency order during application startup.
   */
  initialize?(context: ModuleContext): Promise<void> | void;

  /**
   * Module shutdown hook. Invoked in reverse topological dependency order during graceful shutdown.
   */
  shutdown?(context: ModuleContext): Promise<void> | void;

  /**
   * Express route registration hook for isolated module endpoints.
   */
  registerRoutes?(context: ModuleRouteContext): void;

  /**
   * Optional pre-configured Express router for mounting
   */
  router?: Router;
}

export interface ModuleDescriptor {
  id: string;
  name: string;
  version: string;
  description?: string;
  dependencies: string[];
  permissionsCount: number;
}

export interface ModuleStatusInfo {
  id: string;
  name: string;
  version: string;
  description?: string;
  status: ModuleLifecycleState;
  dependencies: string[];
  permissionsCount: number;
  error?: string;
}

export interface IModuleRegistry {
  register(module: PlatformModule): void;
  unregister(moduleId: string): boolean;
  get(moduleId: string): PlatformModule | undefined;
  has(moduleId: string): boolean;
  list(): ModuleDescriptor[];
  getStatus(moduleId: string): ModuleLifecycleState | undefined;
  listStatuses(): ModuleStatusInfo[];
  initializeAll(context: ModuleContext): Promise<void>;
  shutdownAll(context: ModuleContext): Promise<void>;
  getInitializationOrder(): string[];
  getRouter(): Router;
  reset(): void;
}
