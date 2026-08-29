import { Router } from 'express';
import { auditRoutes } from './audit.routes';
import { settingsRoutes } from './settings.routes';
import { notificationRoutes } from './notifications.routes';
import { attachmentRoutes } from './attachments.routes';
import { activityRoutes } from './activities.routes';

const router = Router();

router.use('/audit-logs', auditRoutes);
router.use('/settings', settingsRoutes);
router.use('/notifications', notificationRoutes);
router.use('/attachments', attachmentRoutes);
router.use('/activities', activityRoutes);

export { router as platformServiceRoutes };
