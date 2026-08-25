/**
 * Platform Module Registry
 *
 * Coordinates registration, dependency validation, topological lifecycle execution,
 * isolated route namespace mounting, and permission catalog registration.
 */

import { Router } from 'express';
import {
  PlatformModule,
  ModuleLifecycleState,
  ModuleDescriptor,
  ModuleStatusInfo,
  ModuleContext,
  IModuleRegistry,
} from '../contracts/module.types';
import {
  ModuleAlreadyRegisteredError,
  ModuleNotFoundError,
  ModuleValidationError,
  ModuleInitializationError,
} from '../errors/moduleErrors';
import { DependencyResolver } from '../lifecycle/dependencyResolver';
import { logger } from '../../../common/utils/logger';

const MODULE_ID_REGEX = /^[a-z][a-z0-9_-]*$/;

export class ModuleRegistry implements IModuleRegistry {
  private modules = new Map<string, PlatformModule>();
  private statuses = new Map<string, ModuleLifecycleState>();
  private statusErrors = new Map<string, string>();
  private moduleRouters = new Map<string, Router>();
  private parentRouter: Router = Router();

  /**
   * Registers a platform module with the registry.
   *
   * Validates module ID format, metadata, prevents duplicate IDs, and sets initial REGISTERED status.
   */
  register(module: PlatformModule): void {
    this.validateModule(module);

    if (this.modules.has(module.id)) {
      throw new ModuleAlreadyRegisteredError(module.id);
    }

    this.modules.set(module.id, module);
    this.statuses.set(module.id, 'REGISTERED');
    logger.info(`Module registered: ${module.id}@${module.version}`);
  }

  /**
   * Unregisters a module (primarily used for test teardown and dynamic reconfiguration).
   */
  unregister(moduleId: string): boolean {
    const existed = this.modules.delete(moduleId);
    this.statuses.delete(moduleId);
    this.statusErrors.delete(moduleId);
    this.moduleRouters.delete(moduleId);
    return existed;
  }

  /**
   * Retrieves a registered module by its ID.
   */
  get(moduleId: string): PlatformModule | undefined {
    return this.modules.get(moduleId);
  }

  /**
   * Checks if a module ID is currently registered.
   */
  has(moduleId: string): boolean {
    return this.modules.has(moduleId);
  }

  /**
   * Lists descriptors for all currently registered modules.
   */
  list(): ModuleDescriptor[] {
    return Array.from(this.modules.values()).map((mod) => ({
      id: mod.id,
      name: mod.name,
      version: mod.version,
      description: mod.description,
      dependencies: mod.dependencies || [],
      permissionsCount: mod.permissions?.length || 0,
    }));
  }

  /**
   * Gets the current lifecycle state of a module.
   */
  getStatus(moduleId: string): ModuleLifecycleState | undefined {
    return this.statuses.get(moduleId);
  }

  /**
   * Lists detailed status objects for all registered modules.
   */
  listStatuses(): ModuleStatusInfo[] {
    return Array.from(this.modules.values()).map((mod) => ({
      id: mod.id,
      name: mod.name,
      version: mod.version,
      description: mod.description,
      status: this.statuses.get(mod.id) || 'REGISTERED',
      dependencies: mod.dependencies || [],
      permissionsCount: mod.permissions?.length || 0,
      error: this.statusErrors.get(mod.id),
    }));
  }

  /**
   * Returns module IDs in resolved topological initialization order.
   */
  getInitializationOrder(): string[] {
    return DependencyResolver.resolveInitializationOrder(this.modules);
  }

  /**
   * Returns the aggregated Express router for all module route endpoints.
   */
  getRouter(): Router {
    return this.parentRouter;
  }

  /**
   * Initializes all registered modules in topological dependency order.
   *
   * 1. Resolves dependencies.
   * 2. Registers module permissions into Platform Permission Registry.
   * 3. Mounts module routes under isolated namespace `/api/v1/:moduleId/*`.
   * 4. Invokes module `initialize(context)` hooks.
   * 5. Transitions lifecycle state to READY.
   */
  async initializeAll(context: ModuleContext): Promise<void> {
    const order = this.getInitializationOrder();

    for (const moduleId of order) {
      const module = this.modules.get(moduleId)!;
      this.statuses.set(moduleId, 'INITIALIZING');
      logger.info(`Initializing module: ${moduleId}`);

      try {
        // 1. Register permissions if contributed by module
        if (module.permissions && module.permissions.length > 0) {
          context.permissionRegistry.register(module.permissions);
        }

        // 2. Setup module route namespace
        const moduleRouter = Router();
        if (module.registerRoutes) {
          module.registerRoutes({
            router: moduleRouter,
            prefix: `/api/v1/${module.id}`,
          });
          this.moduleRouters.set(moduleId, moduleRouter);
          this.parentRouter.use(`/${module.id}`, moduleRouter);
        } else if (module.router) {
          this.moduleRouters.set(moduleId, module.router);
          this.parentRouter.use(`/${module.id}`, module.router);
        }

        // 3. Execute module custom initialization hook
        if (module.initialize) {
          await module.initialize(context);
        }

        this.statuses.set(moduleId, 'READY');
        logger.info(`Module ready: ${moduleId}`);
      } catch (err: any) {
        this.statuses.set(moduleId, 'FAILED');
        const errorMessage = err?.message || 'Unknown initialization error';
        this.statusErrors.set(moduleId, errorMessage);
        logger.error(`Module initialization failed: ${moduleId}`, {
          moduleId,
          error: errorMessage,
        });
        throw new ModuleInitializationError(moduleId, err);
      }
    }
  }

  /**
   * Gracefully shuts down all initialized modules in reverse topological order.
   */
  async shutdownAll(context: ModuleContext): Promise<void> {
    const shutdownOrder = DependencyResolver.resolveShutdownOrder(this.modules);

    for (const moduleId of shutdownOrder) {
      const module = this.modules.get(moduleId);
      if (!module) continue;

      const currentState = this.statuses.get(moduleId);
      if (currentState !== 'READY') {
        this.statuses.set(moduleId, 'STOPPED');
        continue;
      }

      this.statuses.set(moduleId, 'SHUTTING_DOWN');
      logger.info(`Shutting down module: ${moduleId}`);

      try {
        if (module.shutdown) {
          await module.shutdown(context);
        }
      } catch (err: any) {
        const errorMessage = err?.message || 'Unknown shutdown error';
        this.statusErrors.set(moduleId, errorMessage);
        logger.error(`Module shutdown failed for: ${moduleId}`, {
          moduleId,
          error: errorMessage,
        });
        // Continue shutting down remaining modules even if one throws
      } finally {
        if (context.eventBus && typeof context.eventBus.clearSubscriptions === 'function') {
          context.eventBus.clearSubscriptions(moduleId);
        }
        this.statuses.set(moduleId, 'STOPPED');
        logger.info(`Module stopped: ${moduleId}`);
      }
    }
  }

  /**
   * Resets registry state (used for clean testing environments).
   */
  reset(): void {
    this.modules.clear();
    this.statuses.clear();
    this.statusErrors.clear();
    this.moduleRouters.clear();
    this.parentRouter = Router();
  }

  /**
   * Internal validation for module contract compliance.
   */
  private validateModule(module: PlatformModule): void {
    if (!module || typeof module !== 'object') {
      throw new ModuleValidationError('Module definition must be a non-null object.');
    }

    if (!module.id || typeof module.id !== 'string' || !MODULE_ID_REGEX.test(module.id)) {
      throw new ModuleValidationError(
        `Invalid module ID "${module.id}". Module ID must be lowercase, alphanumeric with optional underscores or dashes (e.g. "crm", "sales", "pos").`
      );
    }

    if (!module.name || typeof module.name !== 'string' || module.name.trim().length === 0) {
      throw new ModuleValidationError(`Module "${module.id}" must have a valid non-empty name.`);
    }

    if (!module.version || typeof module.version !== 'string' || module.version.trim().length === 0) {
      throw new ModuleValidationError(`Module "${module.id}" must have a valid non-empty version.`);
    }

    if (module.dependencies && !Array.isArray(module.dependencies)) {
      throw new ModuleValidationError(
        `Module "${module.id}" dependencies must be an array of module ID strings.`
      );
    }

    if (module.dependencies) {
      for (const dep of module.dependencies) {
        if (typeof dep !== 'string' || !MODULE_ID_REGEX.test(dep)) {
          throw new ModuleValidationError(
            `Module "${module.id}" contains invalid dependency ID "${dep}". Dependency IDs must be valid lowercase strings.`
          );
        }
      }
    }
  }
}

// Global Singleton Instance for Platform Runtime
export const platformModuleRegistry = new ModuleRegistry();
