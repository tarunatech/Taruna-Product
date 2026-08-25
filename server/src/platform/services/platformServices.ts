import { PlatformServices } from './contracts/platformServices.types';
import { platformAuditService } from './audit/audit.service';
import { platformSequenceService } from './sequence/sequence.service';
import { platformSettingsService } from './settings/settings.service';
import { platformNotificationService } from './notifications/notification.service';
import { platformAttachmentService } from './attachments/attachment.service';
import { platformActivityService } from './activities/activity.service';

export const platformServices: PlatformServices = {
  audit: platformAuditService,
  sequence: platformSequenceService,
  settings: platformSettingsService,
  notifications: platformNotificationService,
  attachments: platformAttachmentService,
  activities: platformActivityService,
};
