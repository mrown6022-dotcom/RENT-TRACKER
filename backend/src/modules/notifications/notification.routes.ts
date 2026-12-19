import { Router } from 'express';
import { requireAuth } from '../../middleware/requireAuth.js';
import * as notificationController from './notification.controller.js';
import { pushRouter } from './push.routes.js';

export const notificationRouter: Router = Router();
notificationRouter.use(requireAuth);
notificationRouter.get('/', notificationController.listNotifications);
notificationRouter.get('/unread-count', notificationController.getUnreadCount);
notificationRouter.post('/read-all', notificationController.markAllRead);
notificationRouter.delete('/read', notificationController.clearRead);
notificationRouter.post('/:notificationId/read', notificationController.markRead);

export { pushRouter };
