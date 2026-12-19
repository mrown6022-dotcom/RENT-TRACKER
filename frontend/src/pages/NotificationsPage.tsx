import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, Check, Maximize, Trash2, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { PageHeader } from '../components/ui/PageHeader';
import { Spinner } from '../components/ui/Spinner';
import * as notificationApi from '../features/notifications/notificationApi';
import { getApiError } from '../lib/api/errors';
import { formatDateTime } from '../lib/format';
import type { NotificationDto, NotificationType } from '../types/notifications';

const typeIcons: Record<NotificationType, LucideIcon> = {
  rent_reminder: Bell,
  rent_due: Bell,
  rent_overdue: Bell,
  partial_payment: Bell,
  rent_increase: Bell,
  lease_expiry: Bell,
  login_request: Bell,
  device_status: Bell,
  monthly_summary: Bell,
  backup_failure: Bell,
};

function LoadingBlockWithLabel({ label }: { label: string }) {
  return (
    <Card className="flex flex-col items-center justify-center gap-3 py-12 text-center">
      <Spinner className="size-6" />
      <p className="text-sm text-slate-500 dark:text-slate-400">{label}</p>
    </Card>
  );
}

function EmptyBlockWithAction({
  icon: Icon,
  title,
  text,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
}) {
  return (
    <Card className="flex flex-col items-center py-10 text-center">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
        <Icon className="size-6" aria-hidden="true" />
      </div>
      <h3 className="mt-3 font-semibold text-slate-900 dark:text-white">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">{text}</p>
    </Card>
  );
}

function NotificationItem({
  notification,
  onMarkRead,
}: {
  notification: NotificationDto;
  onMarkRead: (id: string) => void;
}) {
  const Icon = typeIcons[notification.type];

  if (!notification.read) {
    return (
      <Card
        key={notification.id}
        className="flex flex-col gap-3 p-4 border-brand-200 dark:border-brand-900/60 bg-brand-50/50 dark:bg-brand-950/20"
      >
        <div className="flex items-start gap-3">
          <div className="flex shrink-0 size-10 items-center justify-center rounded-xl bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
            <Icon className="size-5" aria-hidden="true" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold text-slate-900 dark:text-white">{notification.title}</h3>
              <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                {formatDateTime(notification.createdAt)}
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{notification.message}</p>
            {notification.link && (
              <a
                href={notification.link}
                className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-800 dark:text-brand-300"
              >
                View
                <Maximize className="size-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <Button variant="secondary" size="sm" onClick={() => onMarkRead(notification.id)}>
            <Check className="size-4" aria-hidden="true" /> Mark read
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <Card key={notification.id} className="flex flex-col gap-3 p-4">
      <div className="flex items-start gap-3">
        <div className="flex shrink-0 size-10 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
          <Icon className="size-5" aria-hidden="true" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold text-slate-900 dark:text-white">{notification.title}</h3>
            <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
              {formatDateTime(notification.createdAt)}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{notification.message}</p>
          {notification.readAt && (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Read {formatDateTime(notification.readAt)}
            </p>
          )}
          {notification.link && (
            <a
              href={notification.link}
              className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400"
            >
              View
              <Maximize className="size-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </Card>
  );
}

function NotificationHeader({
  unreadCount,
  onMarkAllRead,
  onClearRead,
}: {
  unreadCount: number;
  onMarkAllRead: () => void;
  onClearRead: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
      <div>
        <h2 className="text-xl font-semibold text-slate-900 dark:text-white">Notifications</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {unreadCount} unread notification{unreadCount === 1 ? '' : 's'}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {unreadCount > 0 && (
          <Button variant="secondary" size="sm" onClick={onMarkAllRead}>
            <Check className="size-4" aria-hidden="true" /> Mark all read
          </Button>
        )}
        <Button variant="secondary" size="sm" onClick={onClearRead} className="border-red-200 text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:text-red-300 dark:hover:bg-red-950/40">
          <Trash2 className="size-4" aria-hidden="true" /> Clear read
        </Button>
      </div>
    </div>
  );
}

function NotificationTabs({
  activeTab,
  onTabChange,
  unreadCount,
}: {
  activeTab: 'all' | 'unread';
  onTabChange: (tab: 'all' | 'unread') => void;
  unreadCount: number;
}) {
  return (
    <div className="flex gap-1 mb-4 border-b border-slate-200 dark:border-slate-800">
      <button
        type="button"
        onClick={() => onTabChange('all')}
        className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
          activeTab === 'all'
            ? 'border-brand-600 text-brand-600 dark:text-brand-400'
            : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400'
        }`}
      >
        All
      </button>
      <button
        type="button"
        onClick={() => onTabChange('unread')}
        className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
          activeTab === 'unread'
            ? 'border-brand-600 text-brand-600 dark:text-brand-400'
            : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400'
        }`}
      >
        Unread
        {unreadCount > 0 && (
          <span className="ml-2 inline-flex size-5 items-center justify-center rounded-full bg-brand-600 text-white text-xs font-bold">
            {unreadCount}
          </span>
        )}
      </button>
    </div>
  );
}

export function NotificationsPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'all' | 'unread'>('all');
  const [actionError, setActionError] = useState<string | null>(null);

  const notificationsQuery = useQuery({
    queryKey: ['notifications', activeTab],
    queryFn: () => notificationApi.listNotifications({ unreadOnly: activeTab === 'unread' ? 'true' : undefined }),
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => notificationApi.markRead(id),
    onMutate: () => setActionError(null),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
    onError: (error) => setActionError(getApiError(error).message),
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => notificationApi.markAllRead(),
    onMutate: () => setActionError(null),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
    onError: (error) => setActionError(getApiError(error).message),
  });

  const clearReadMutation = useMutation({
    mutationFn: () => notificationApi.clearRead(),
    onMutate: () => setActionError(null),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
    onError: (error) => setActionError(getApiError(error).message),
  });

  const notifications = notificationsQuery.data?.items ?? [];
  const unreadCount = notificationsQuery.data?.unreadCount ?? 0;

  return (
    <>
      <PageHeader
        title="Notifications"
        description="View and manage your in-app notifications. Unread notifications are highlighted."
      />

      {actionError ? (
        <Alert tone="error" className="mb-4">
          <div className="flex items-start justify-between gap-3">
            <span>{actionError}</span>
            <button type="button" onClick={() => setActionError(null)} className="shrink-0 text-xs font-semibold underline underline-offset-2">
              Dismiss
            </button>
          </div>
        </Alert>
      ) : null}

      <NotificationHeader
        unreadCount={unreadCount}
        onMarkAllRead={() => markAllReadMutation.mutate()}
        onClearRead={() => clearReadMutation.mutate()}
      />

      <NotificationTabs activeTab={activeTab} onTabChange={setActiveTab} unreadCount={unreadCount} />

      <section aria-label="Notifications list" className="space-y-3">
        {notificationsQuery.isLoading ? (
          <LoadingBlockWithLabel label="Loading notifications..." />
        ) : notificationsQuery.isError ? (
          <ErrorBlockWithRetry message={getApiError(notificationsQuery.error).message} onRetry={() => void notificationsQuery.refetch()} />
        ) : notifications.length === 0 ? (
          <EmptyBlockWithAction
            icon={Bell}
            title="No notifications"
            text={activeTab === 'unread' ? 'All caught up! No unread notifications.' : 'You have no notifications yet.'}
          />
        ) : (
          notifications.map((notification) => (
            <NotificationItem
              key={notification.id}
              notification={notification}
              onMarkRead={(id) => markReadMutation.mutate(id)}
            />
          ))
        )}
      </section>
    </>
  );
}

function ErrorBlockWithRetry({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Alert tone="error">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <span>{message}</span>
        <button type="button" onClick={onRetry} className="self-start text-xs font-semibold underline underline-offset-2 sm:self-auto">
          Try again
        </button>
      </div>
    </Alert>
  );
}