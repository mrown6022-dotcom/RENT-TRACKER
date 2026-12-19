import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/apiResponse.js';
import { parseQuery } from '../../utils/query.js';
import { getAuthUser } from '../auth/auth.helpers.js';
import { readParam } from '../../utils/params.js';
import { listNotificationsQuerySchema } from './notification.schema.js';
import * as notificationService from './notification.service.js';

export async function listNotifications(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  const query = parseQuery(listNotificationsQuerySchema, req.query);
  sendSuccess(res, await notificationService.listNotifications(user.id, query));
}

export async function getUnreadCount(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(res, {
    unreadCount: await notificationService.getUnreadNotificationCount(user.id),
  });
}

export async function markRead(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(
    res,
    await notificationService.markNotificationRead(user.id, readParam(req.params.notificationId)),
  );
}

export async function markAllRead(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(res, await notificationService.markAllNotificationsRead(user.id));
}

export async function clearRead(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(res, await notificationService.clearReadNotifications(user.id));
}
