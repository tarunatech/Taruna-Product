import { AuthIdentity, AuthUserPayload } from './common.types';
import {
  OrganizationContext,
  OrganizationRecoveryContext,
} from '../../platform/contracts/organization/organization.types';
import type { SubscriptionEvaluationResult } from '../../platform/subscriptions/subscriptionEvaluator.service';

declare global {
  namespace Express {
    interface Request {
      id: string;
      auth?: AuthIdentity;
      user?: AuthUserPayload;
      context?: OrganizationContext;
      recoveryContext?: OrganizationRecoveryContext;
      subscriptionEvaluation?: SubscriptionEvaluationResult;
    }
  }
}
