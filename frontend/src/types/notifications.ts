export type NotificationType =
  | 'rent_reminder'
  | 'rent_due'
  | 'rent_overdue'
  | 'partial_payment'
  | 'rent_increase'
  | 'lease_expiry'
  | 'login_request'
  | 'device_status'
  | 'monthly_summary'
  | 'backup_failure';

export interface NotificationDto {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  link: string;
  read: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface ListNotificationsQuery {
  type?: string;
  limit?: number;
  unreadOnly?: 'true' | 'false';
}

export interface ListNotificationsResponse {
  items: NotificationDto[];
  unreadCount: number;
  total: number;
  type?: string;
  unreadOnly?: boolean;
}