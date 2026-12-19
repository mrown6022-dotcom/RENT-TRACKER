import type { Types } from 'mongoose';
import { ApiError } from '../../utils/ApiError.js';
import { isDuplicateKeyError } from '../../utils/mongoErrors.js';
import { assertObjectId } from '../../utils/objectId.js';
import {
  NotificationModel,
  type NotificationDocument,
  type NotificationType,
} from './notification.model.js';
import type { ListNotificationsQuery } from './notification.schema.js';

export interface CreateNotificationInput {
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  dedupeKey?: string;
}

export function toNotificationDto(notification: NotificationDocument) {
  return {
    id: notification._id.toString(),
    type: notification.type,
    title: notification.title,
    message: notification.message,
    link: notification.link,
    read: notification.readAt !== null,
    readAt: notification.readAt,
    createdAt: notification.createdAt,
  };
}

export type NotificationDto = ReturnType<typeof toNotificationDto>;

/**
 * Creates an in-app notification. When dedupeKey is supplied, the notification is created at
 * most once; returns null when an equivalent notification already exists.
 */
export async function createNotification(
  ownerId: string | Types.ObjectId,
  input: CreateNotificationInput,
): Promise<NotificationDto | null> {
  const ownerObjectId = assertObjectId(ownerId.toString(), 'Owner not found');
  const base = {
    ownerId: ownerObjectId,
    type: input.type,
    title: input.title,
    message: input.message,
    link: input.link ?? '',
  };
  try {
    if (input.dedupeKey) {
      const existing = await NotificationModel.findOne({ dedupeKey: input.dedupeKey });
      if (existing) {
        return null;
      }
      const created = await NotificationModel.create({ ...base, dedupeKey: input.dedupeKey });
      return toNotificationDto(created);
    }
    const created = await NotificationModel.create(base);
    return toNotificationDto(created);
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      return null;
    }
    throw error;
  }
}

export async function getUnreadNotificationCount(ownerId: string): Promise<number> {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  return NotificationModel.countDocuments({ ownerId: ownerObjectId, readAt: null });
}

export async function listNotifications(ownerId: string, query: ListNotificationsQuery = {}) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const filter: Record<string, unknown> = { ownerId: ownerObjectId };
  if (query.type) {
    filter.type = query.type;
  }
  if (query.unreadOnly === 'true') {
    filter.readAt = null;
  }
  const limit = query.limit ?? 100;
  const [items, unreadCount, total] = await Promise.all([
    NotificationModel.find(filter).sort({ createdAt: -1 }).limit(limit),
    NotificationModel.countDocuments({ ownerId: ownerObjectId, readAt: null }),
    NotificationModel.countDocuments(filter),
  ]);
  return {
    items: items.map(toNotificationDto),
    unreadCount,
    total,
    ...(query.type ? { type: query.type } : {}),
    ...(query.unreadOnly === 'true' ? { unreadOnly: true } : {}),
  };
}

export async function markNotificationRead(ownerId: string, notificationId: string) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const notification = await NotificationModel.findOne({
    _id: assertObjectId(notificationId, 'Notification not found'),
    ownerId: ownerObjectId,
  });
  if (!notification) {
    throw ApiError.notFound('Notification not found');
  }
  if (!notification.readAt) {
    notification.readAt = new Date();
    await notification.save();
  }
  const unreadCount = await NotificationModel.countDocuments({
    ownerId: ownerObjectId,
    readAt: null,
  });
  return { notification: toNotificationDto(notification), unreadCount };
}

export async function markAllNotificationsRead(ownerId: string) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const now = new Date();
  const result = await NotificationModel.updateMany(
    { ownerId: ownerObjectId, readAt: null },
    { $set: { readAt: now } },
  );
  return { updated: result.modifiedCount, unreadCount: 0 };
}

export async function clearReadNotifications(ownerId: string) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const result = await NotificationModel.deleteMany({ ownerId: ownerObjectId, readAt: { $ne: null } });
  return { deleted: result.deletedCount };
}
