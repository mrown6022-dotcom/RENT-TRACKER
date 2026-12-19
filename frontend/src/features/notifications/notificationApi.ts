import { client } from '../../lib/api/client';
import type { ApiSuccess } from '../../types/api';
import type { ListNotificationsQuery, ListNotificationsResponse, NotificationDto } from '../../types/notifications';

function enc(value: string): string {
  return encodeURIComponent(value);
}

export async function listNotifications(params: ListNotificationsQuery = {}): Promise<ListNotificationsResponse> {
  const res = await client.get<ApiSuccess<ListNotificationsResponse>>('/notifications', { params });
  return res.data.data;
}

export async function getUnreadCount(): Promise<number> {
  const res = await client.get<ApiSuccess<{ unreadCount: number }>>('/notifications/unread-count');
  return res.data.data.unreadCount;
}

export async function markRead(notificationId: string): Promise<{ notification: NotificationDto; unreadCount: number }> {
  const res = await client.post<ApiSuccess<{ notification: NotificationDto; unreadCount: number }>>(
    `/notifications/${enc(notificationId)}/read`,
  );
  return res.data.data;
}

export async function markAllRead(): Promise<{ updated: number; unreadCount: number }> {
  const res = await client.post<ApiSuccess<{ updated: number; unreadCount: number }>>('/notifications/read-all');
  return res.data.data;
}

export async function clearRead(): Promise<{ deleted: number }> {
  const res = await client.post<ApiSuccess<{ deleted: number }>>('/notifications/read');
  return res.data.data;
}