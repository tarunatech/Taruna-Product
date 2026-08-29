/**
 * Platform Services Unified Container Types
 */

import { IAuditService } from './audit.types';
import { ISequenceService } from './sequence.types';
import { ISettingsService } from './settings.types';
import { INotificationService } from './notification.types';
import { IAttachmentService } from './attachment.types';
import { IActivityService } from './activity.types';

export interface PlatformServices {
  audit: IAuditService;
  sequence: ISequenceService;
  settings: ISettingsService;
  notifications: INotificationService;
  attachments: IAttachmentService;
  activities: IActivityService;
}

export * from './audit.types';
export * from './sequence.types';
export * from './settings.types';
export * from './notification.types';
export * from './attachment.types';
export * from './activity.types';
