import { AuthIdentity, AuthUserPayload } from './common.types';
import { OrganizationContext } from '../../platform/contracts/organization/organization.types';

declare global {
  namespace Express {
    interface Request {
      id: string;
      auth?: AuthIdentity;
      user?: AuthUserPayload;
      context?: OrganizationContext;
    }
  }
}
