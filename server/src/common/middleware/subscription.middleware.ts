import { Request, Response, NextFunction } from 'express';
import { resolveSubscriptionEnforcementEnabled } from '../../config/subscriptionConfig';
import {
  isValidProductModulePair,
  ModuleKey,
  ProductKey,
} from '../../database/schema';
import {
  evaluateOrganizationSubscription,
  SubscriptionEvaluationResult,
} from '../../platform/subscriptions/subscriptionEvaluator.service';
import { StandardErrorCode } from '../../platform/contracts/api/api.types';
import {
  BadRequestError,
  ForbiddenError,
  SubscriptionIntegrityError,
  UnauthorizedError,
} from '../errors/HttpErrors';
import { logger } from '../utils/logger';

export interface SubscriptionMiddlewareOptions {
  /** Override for deterministic time-boundary tests; defaults to current wall clock. */
  getNow?: () => Date;
  /** Override for deterministic enforcement toggle in isolated tests; defaults to shared runtime resolver. */
  isEnforcementEnabled?: () => boolean;
}

const READ_ONLY_HTTP_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function toDenialError(
  evaluation: SubscriptionEvaluationResult,
  organizationId: string
): Error {
  if (evaluation.statusCode === 500) {
    logger.error('[SubscriptionMiddleware] Subscription integrity failure detected', {
      organizationId,
      code: evaluation.errorCode,
      reason: evaluation.diagnosticReason,
    });
    return new SubscriptionIntegrityError(
      evaluation.clientMessage || 'Organization subscription state failed integrity verification.'
    );
  }

  return new ForbiddenError(
    evaluation.clientMessage || 'Access denied due to organization subscription state.',
    evaluation.errorCode || StandardErrorCode.FORBIDDEN
  );
}

async function resolveRequestSubscriptionEvaluation(
  req: Request,
  organizationId: string,
  options?: SubscriptionMiddlewareOptions
): Promise<SubscriptionEvaluationResult> {
  // Reuse strictly within this single HTTP request lifecycle for the same organizationId
  if (
    req.subscriptionEvaluation &&
    req.subscriptionEvaluation.organizationId === organizationId
  ) {
    return req.subscriptionEvaluation;
  }

  const now = options?.getNow ? options.getNow() : new Date();
  const evaluation = await evaluateOrganizationSubscription(organizationId, { now });
  req.subscriptionEvaluation = evaluation;
  return evaluation;
}

/**
 * Enforces an active, valid organization subscription (TRIALING or ACTIVE within bounds)
 * after `requireAuth` and `requireOrganization` and before RBAC permission checks.
 */
export const requireActiveSubscription = (options?: SubscriptionMiddlewareOptions) => {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      if (!resolveSubscriptionEnforcementEnabled(options)) {
        return next();
      }

      const userId = req.auth?.userId || req.user?.userId;
      if (!userId) {
        throw new UnauthorizedError('Authentication required before subscription check');
      }

      const organizationId = req.context?.organizationId;
      if (!organizationId) {
        throw new BadRequestError(
          'Organization context required. Ensure requireOrganization runs before requireActiveSubscription.'
        );
      }

      const evaluation = await resolveRequestSubscriptionEvaluation(req, organizationId, options);
      if (!evaluation.allowed) {
        return next(toDenialError(evaluation, organizationId));
      }

      return next();
    } catch (error) {
      return next(error);
    }
  };
};

/**
 * Enforces that a canonical `(productKey, moduleKey)` entitlement row is enabled for the active
 * organization subscription. Unknown product/module pairs fail closed.
 */
export const requireModule = (
  productKey: ProductKey | string,
  moduleKey: ModuleKey | string,
  options?: SubscriptionMiddlewareOptions
) => {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      if (!resolveSubscriptionEnforcementEnabled(options)) {
        return next();
      }

      if (!isValidProductModulePair(productKey, moduleKey)) {
        return next(
          new ForbiddenError(
            'Access denied: requested module is not a supported platform module.',
            StandardErrorCode.MODULE_NOT_ENTITLED
          )
        );
      }

      const userId = req.auth?.userId || req.user?.userId;
      if (!userId) {
        throw new UnauthorizedError('Authentication required before module entitlement check');
      }

      const organizationId = req.context?.organizationId;
      if (!organizationId) {
        throw new BadRequestError(
          'Organization context required. Ensure requireOrganization runs before requireModule.'
        );
      }

      const evaluation = await resolveRequestSubscriptionEvaluation(req, organizationId, options);
      if (!evaluation.allowed) {
        return next(toDenialError(evaluation, organizationId));
      }

      const isEntitled = evaluation.isEntitlementEnabled?.(productKey, moduleKey) ?? false;
      if (!isEntitled) {
        return next(
          new ForbiddenError(
            `Your current subscription does not include access to module "${moduleKey}".`,
            StandardErrorCode.MODULE_NOT_ENTITLED
          )
        );
      }

      return next();
    } catch (error) {
      return next(error);
    }
  };
};

/**
 * Method-aware subscription guard for cross-cutting tenant platform routers:
 * preserves read operations (GET/HEAD/OPTIONS) when a subscription expires or cancels,
 * while gating write mutations behind `requireActiveSubscription`.
 */
export const requireActiveSubscriptionForMutations = (
  options?: SubscriptionMiddlewareOptions
) => {
  const activeGuard = requireActiveSubscription(options);
  return async (req: Request, res: Response, next: NextFunction) => {
    if (READ_ONLY_HTTP_METHODS.has(req.method.toUpperCase())) {
      return next();
    }
    return activeGuard(req, res, next);
  };
};
