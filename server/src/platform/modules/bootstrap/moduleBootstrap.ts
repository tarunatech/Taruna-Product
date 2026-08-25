/**
 * Platform Module Bootstrap & Lifecycle Orchestrator
 */

import { IModuleRegistry, ModuleContext } from '../contracts/module.types';
import { platformModuleRegistry } from '../registry/moduleRegistry';
import { IEventBus } from '../../events/contracts/event.types';
import { platformEventBus } from '../../events/bus/inMemoryEventBus';
import { PlatformServices } from '../../services/contracts/platformServices.types';
import { platformServices as defaultPlatformServices } from '../../services/platformServices';
import { PermissionRegistry } from '../../rbac/permissionRegistry';
import { logger } from '../../../common/utils/logger';
import { db } from '../../../database/db';
import { config } from '../../../config';

/**
 * Creates a standard controlled ModuleContext for platform execution.
 */
export const createModuleContext = (
  registry: IModuleRegistry = platformModuleRegistry,
  eventBus: IEventBus = platformEventBus,
  services: PlatformServices = defaultPlatformServices
): ModuleContext => {
  return {
    logger,
    database: db,
    permissionRegistry: {
      register: (defs) => PermissionRegistry.register(defs),
      getRegistered: () => PermissionRegistry.getRegistered(),
      has: (key) => PermissionRegistry.has(key),
    },
    config,
    moduleRegistry: registry,
    eventBus,
    services,
  };
};

/**
 * Bootstraps and initializes all registered platform modules in topological dependency order.
 */
export const bootstrapPlatformModules = async (
  registry: IModuleRegistry = platformModuleRegistry,
  eventBus: IEventBus = platformEventBus,
  services: PlatformServices = defaultPlatformServices
): Promise<void> => {
  const context = createModuleContext(registry, eventBus, services);
  logger.info(`Bootstrapping platform modules (${registry.list().length} registered)...`);
  await registry.initializeAll(context);
  logger.info('Platform modules initialized successfully.');
};

/**
 * Initiates graceful shutdown of all registered platform modules in reverse topological order.
 */
export const shutdownPlatformModules = async (
  registry: IModuleRegistry = platformModuleRegistry,
  eventBus: IEventBus = platformEventBus,
  services: PlatformServices = defaultPlatformServices
): Promise<void> => {
  const context = createModuleContext(registry, eventBus, services);
  logger.info('Shutting down platform modules...');
  await registry.shutdownAll(context);
  await eventBus.shutdown();
  logger.info('Platform modules shutdown completed.');
};
