/**
 * Platform Module Dependency Resolver
 *
 * Implements deterministic topological sorting, missing dependency validation,
 * and cycle detection with descriptive cycle path error messages.
 */

import { PlatformModule } from '../contracts/module.types';
import {
  ModuleDependencyError,
  ModuleCircularDependencyError,
} from '../errors/moduleErrors';

export class DependencyResolver {
  /**
   * Resolves topological initialization order for a collection of registered modules.
   *
   * Dependencies are guaranteed to appear before dependent modules in the resulting array.
   *
   * @param modules Map of registered PlatformModule objects
   * @returns Array of module IDs in topological execution order
   * @throws ModuleDependencyError if a required dependency is missing
   * @throws ModuleCircularDependencyError if a circular dependency is detected
   */
  static resolveInitializationOrder(modules: Map<string, PlatformModule>): string[] {
    const allIds = Array.from(modules.keys());
    if (allIds.length === 0) {
      return [];
    }

    // 1. Validate that all declared dependencies are registered
    for (const [id, module] of modules.entries()) {
      const deps = module.dependencies || [];
      for (const depId of deps) {
        if (!modules.has(depId)) {
          throw new ModuleDependencyError(id, depId);
        }
        if (depId === id) {
          throw new ModuleCircularDependencyError([id, id]);
        }
      }
    }

    // 2. Build In-Degree and Adjacency List for Kahn's Algorithm
    // Edge: dep -> dependent (dep must be initialized before dependent)
    const inDegree = new Map<string, number>();
    const dependentsMap = new Map<string, string[]>();

    for (const id of allIds) {
      inDegree.set(id, 0);
      dependentsMap.set(id, []);
    }

    for (const [id, module] of modules.entries()) {
      const deps = module.dependencies || [];
      inDegree.set(id, deps.length);

      for (const depId of deps) {
        dependentsMap.get(depId)!.push(id);
      }
    }

    // 3. Queue nodes with in-degree 0 (no dependencies)
    // Maintain deterministic ordering
    const queue: string[] = allIds.filter((id) => inDegree.get(id) === 0);
    const resolvedOrder: string[] = [];

    while (queue.length > 0) {
      const current = queue.shift()!;
      resolvedOrder.push(current);

      const dependents = dependentsMap.get(current) || [];
      for (const dependentId of dependents) {
        const remaining = (inDegree.get(dependentId) || 1) - 1;
        inDegree.set(dependentId, remaining);
        if (remaining === 0) {
          queue.push(dependentId);
        }
      }
    }

    // 4. Check for cycles if not all modules could be resolved
    if (resolvedOrder.length < allIds.length) {
      const unresolvedIds = allIds.filter((id) => (inDegree.get(id) || 0) > 0);
      const cyclePath = this.findCycle(unresolvedIds, modules);
      throw new ModuleCircularDependencyError(cyclePath);
    }

    return resolvedOrder;
  }

  /**
   * Resolves reverse topological order for graceful module shutdown.
   * Dependents are shut down before their dependencies.
   */
  static resolveShutdownOrder(modules: Map<string, PlatformModule>): string[] {
    const initOrder = this.resolveInitializationOrder(modules);
    return initOrder.slice().reverse();
  }

  /**
   * Performs DFS traversal to extract the exact cycle sequence for error reporting.
   */
  private static findCycle(
    unresolvedIds: string[],
    modules: Map<string, PlatformModule>
  ): string[] {
    const visited = new Set<string>();
    const recursionStack = new Set<string>();
    const path: string[] = [];

    const dfs = (node: string): string[] | null => {
      visited.add(node);
      recursionStack.add(node);
      path.push(node);

      const module = modules.get(node);
      const deps = module?.dependencies || [];

      for (const dep of deps) {
        if (!recursionStack.has(dep)) {
          if (!visited.has(dep)) {
            const cycle = dfs(dep);
            if (cycle) return cycle;
          }
        } else {
          // Cycle found! Extract cycle from the path
          const cycleStart = path.indexOf(dep);
          return [...path.slice(cycleStart), dep];
        }
      }

      path.pop();
      recursionStack.delete(node);
      return null;
    };

    for (const id of unresolvedIds) {
      if (!visited.has(id)) {
        const cycle = dfs(id);
        if (cycle) return cycle;
      }
    }

    return unresolvedIds;
  }
}
