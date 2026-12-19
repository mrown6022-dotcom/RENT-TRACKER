import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  Check,
  Clock,
  Laptop,
  Loader2,
  LogOut,
  Monitor,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Tablet,
  Trash2,
  UserPlus,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { Alert } from '../components/ui/Alert';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { PageHeader } from '../components/ui/PageHeader';
import { Spinner } from '../components/ui/Spinner';
import * as authApi from '../features/auth/authApi';
import { getApiError } from '../lib/api/errors';
import { formatDateTime } from '../lib/format';
import type { ActivityItem, DeviceWithCurrent, LoginRequestItem, SessionItem } from '../types/auth';

type TabKey = 'requests' | 'devices' | 'sessions' | 'activity';

const tabs: Array<{ key: TabKey; label: string; icon: LucideIcon }> = [
  { key: 'requests', label: 'Requests', icon: UserPlus },
  { key: 'devices', label: 'Devices', icon: ShieldCheck },
  { key: 'sessions', label: 'Sessions', icon: LogOut },
  { key: 'activity', label: 'Activity', icon: Activity },
];

function platformIcon(platform: string): LucideIcon {
  if (platform === 'mobile') {
    return Smartphone;
  }
  if (platform === 'tablet') {
    return Tablet;
  }
  if (platform === 'desktop') {
    return Laptop;
  }
  return Monitor;
}

function platformLabel(platform: string): string {
  if (platform === 'mobile') {
    return 'Mobile device';
  }
  if (platform === 'tablet') {
    return 'Tablet';
  }
  if (platform === 'desktop') {
    return 'Desktop browser';
  }
  return 'Unknown platform';
}

const deviceTone: Record<string, 'success' | 'danger' | 'warning' | 'neutral'> = {
  approved: 'success',
  rejected: 'danger',
  revoked: 'warning',
  pending: 'warning',
};

const activityStyles: Record<string, { label: string; tone: 'brand' | 'success' | 'warning' | 'danger' | 'neutral' }> = {
  setup_completed: { label: 'Owner account created', tone: 'brand' },
  login_success: { label: 'Signed in', tone: 'success' },
  login_failed: { label: 'Failed sign-in', tone: 'danger' },
  login_pending: { label: 'New device requested', tone: 'warning' },
  device_approved: { label: 'Device approved', tone: 'success' },
  device_rejected: { label: 'Device rejected', tone: 'danger' },
  device_blocked: { label: 'Blocked device attempt', tone: 'danger' },
  device_revoked: { label: 'Device revoked', tone: 'warning' },
  logout: { label: 'Signed out', tone: 'neutral' },
  refresh_reuse_detected: { label: 'Session security alert', tone: 'danger' },
  password_changed: { label: 'Password changed', tone: 'brand' },
  recovery_key_rotated: { label: 'Recovery key rotated', tone: 'brand' },
  recovery_failed: { label: 'Recovery failed', tone: 'danger' },
  account_recovered: { label: 'Account recovered', tone: 'brand' },
  sessions_revoked: { label: 'Sessions revoked', tone: 'warning' },
};

function LoadingBlock({ label }: { label: string }) {
  return (
    <Card className="flex flex-col items-center justify-center gap-3 py-12 text-center">
      <Spinner className="size-6" />
      <p className="text-sm text-slate-500 dark:text-slate-400">{label}</p>
    </Card>
  );
}

function ErrorBlock({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Alert tone="error">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <span>{message}</span>
        <button
          type="button"
          onClick={onRetry}
          className="self-start text-xs font-semibold underline underline-offset-2 sm:self-auto"
        >
          Try again
        </button>
      </div>
    </Alert>
  );
}

function EmptyBlock({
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

export function DevicesPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<TabKey>('requests');
  const [actionError, setActionError] = useState<string | null>(null);

  const pendingQuery = useQuery({
    queryKey: ['device-requests'],
    queryFn: authApi.listPendingRequests,
    refetchInterval: 15_000,
  });
  const devicesQuery = useQuery({
    queryKey: ['devices'],
    queryFn: authApi.listDevices,
  });
  const sessionsQuery = useQuery({
    queryKey: ['auth', 'sessions'],
    queryFn: authApi.listSessions,
  });
  const activityQuery = useQuery({
    queryKey: ['auth', 'activity'],
    queryFn: () => authApi.listActivity(50),
  });

  function refreshRelated(): void {
    void queryClient.invalidateQueries({ queryKey: ['device-requests'] });
    void queryClient.invalidateQueries({ queryKey: ['devices'] });
    void queryClient.invalidateQueries({ queryKey: ['auth', 'sessions'] });
    void queryClient.invalidateQueries({ queryKey: ['auth', 'activity'] });
  }

  function handleMutationError(error: unknown): void {
    setActionError(getApiError(error).message);
  }

  const approveMutation = useMutation({
    mutationFn: authApi.approveRequest,
    onMutate: () => setActionError(null),
    onSuccess: refreshRelated,
    onError: handleMutationError,
  });

  const rejectMutation = useMutation({
    mutationFn: authApi.rejectRequest,
    onMutate: () => setActionError(null),
    onSuccess: refreshRelated,
    onError: handleMutationError,
  });

  const revokeDeviceMutation = useMutation({
    mutationFn: authApi.revokeDevice,
    onMutate: () => setActionError(null),
    onSuccess: refreshRelated,
    onError: handleMutationError,
  });

  const revokeSessionMutation = useMutation({
    mutationFn: authApi.revokeSession,
    onMutate: () => setActionError(null),
    onSuccess: refreshRelated,
    onError: handleMutationError,
  });

  const logoutOthersMutation = useMutation({
    mutationFn: authApi.logoutOtherSessions,
    onMutate: () => setActionError(null),
    onSuccess: refreshRelated,
    onError: handleMutationError,
  });

  const pendingRequests = pendingQuery.data ?? [];
  const devices = devicesQuery.data ?? [];
  const sessions = sessionsQuery.data ?? [];
  const activity = activityQuery.data ?? [];

  const counts: Record<TabKey, number> = {
    requests: pendingRequests.length,
    devices: devices.length,
    sessions: sessions.length,
    activity: activity.length,
  };

  const isRefreshing =
    pendingQuery.isFetching ||
    devicesQuery.isFetching ||
    sessionsQuery.isFetching ||
    activityQuery.isFetching;

  function refreshAll(): void {
    void Promise.all([
      pendingQuery.refetch(),
      devicesQuery.refetch(),
      sessionsQuery.refetch(),
      activityQuery.refetch(),
    ]);
  }

  function handleApprove(request: LoginRequestItem): void {
    approveMutation.mutate(request.id);
  }

  function handleReject(request: LoginRequestItem): void {
    const confirmed = window.confirm(
      `Reject the sign-in request from "${request.deviceName}"? That device will not be able to sign in.`,
    );
    if (confirmed) {
      rejectMutation.mutate(request.id);
    }
  }

  function handleRevokeDevice(device: DeviceWithCurrent): void {
    const confirmed = window.confirm(
      `Revoke access for "${device.name}"? All of its sessions end immediately.`,
    );
    if (confirmed) {
      revokeDeviceMutation.mutate(device.id);
    }
  }

  function handleRevokeSession(session: SessionItem): void {
    const confirmed = window.confirm(`Sign out the session on "${session.deviceName}"?`);
    if (confirmed) {
      revokeSessionMutation.mutate(session.id);
    }
  }

  function handleLogoutOthers(): void {
    const confirmed = window.confirm(
      'Sign out every other active session? Other devices will need to sign in again.',
    );
    if (confirmed) {
      logoutOthersMutation.mutate();
    }
  }

  const otherSessions = sessions.filter((session) => !session.current).length;

  return (
    <>
      <PageHeader
        title="Devices & access"
        description="Approve new devices, manage active sessions and review sign-in activity."
        actions={
          <Button variant="secondary" size="sm" onClick={refreshAll} disabled={isRefreshing}>
            <RefreshCw
              className={`size-4 ${isRefreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            Refresh
          </Button>
        }
      />

      <div className="mb-5 flex items-start gap-3 rounded-2xl border border-brand-100 bg-brand-50/70 p-4 dark:border-brand-900/50 dark:bg-brand-950/30">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-brand-700 dark:text-brand-400" aria-hidden="true" />
        <p className="text-sm leading-relaxed text-brand-900 dark:text-brand-100">
          A new browser can only open rental records after you approve it here from an already
          approved device. Revoking a device ends its access immediately.
        </p>
      </div>

      {actionError ? (
        <Alert tone="error" className="mb-4">
          <div className="flex items-start justify-between gap-3">
            <span>{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="shrink-0 text-xs font-semibold underline underline-offset-2"
            >
              Dismiss
            </button>
          </div>
        </Alert>
      ) : null}

      <div
        role="tablist"
        aria-label="Device access sections"
        className="mb-5 grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 sm:flex sm:gap-1 dark:border-slate-800 dark:bg-slate-900"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.key;
          const count = counts[tab.key];
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-3 text-sm font-semibold transition sm:shrink-0 sm:justify-start sm:px-3.5 ${
                active
                  ? 'bg-brand-700 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <tab.icon className="size-4" aria-hidden="true" />
              {tab.label}
              {tab.key === 'requests' && count > 0 ? (
                <span
                  className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    active ? 'bg-white/20 text-white' : 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300'
                  }`}
                >
                  {count}
                </span>
              ) : (
                <span
                  className={`text-[11px] font-medium ${
                    active ? 'text-brand-100' : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {activeTab === 'requests' ? (
        <section aria-label="Pending device requests" className="space-y-3">
          {pendingQuery.isLoading ? <LoadingBlock label="Loading device requests..." /> : null}
          {pendingQuery.isError ? (
            <ErrorBlock
              message={getApiError(pendingQuery.error).message}
              onRetry={() => void pendingQuery.refetch()}
            />
          ) : null}
          {!pendingQuery.isLoading && !pendingQuery.isError && pendingRequests.length === 0 ? (
            <EmptyBlock
              icon={ShieldCheck}
              title="No pending requests"
              text="When someone signs in from a new device, the approval request appears here until you approve or reject it."
            />
          ) : null}
          {pendingRequests.map((request) => {
            const Icon = platformIcon(request.platform);
            const approving = approveMutation.isPending && approveMutation.variables === request.id;
            const rejecting = rejectMutation.isPending && rejectMutation.variables === request.id;
            return (
              <Card
                key={request.id}
                className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
                    <Icon className="size-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-semibold text-slate-900 dark:text-white">
                        {request.deviceName}
                      </p>
                      <Badge tone="warning">Pending approval</Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {platformLabel(request.platform)}
                      {request.ip ? ` · ${request.ip}` : ''}
                    </p>
                    <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                      Requested {formatDateTime(request.createdAt)} · Expires{' '}
                      {formatDateTime(request.expiresAt)}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleReject(request)}
                    disabled={approving || rejecting}
                  >
                    {rejecting ? (
                      <Spinner className="size-4" />
                    ) : (
                      <X className="size-4" aria-hidden="true" />
                    )}
                    Reject
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => handleApprove(request)}
                    disabled={approving || rejecting}
                  >
                    {approving ? (
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Check className="size-4" aria-hidden="true" />
                    )}
                    Approve
                  </Button>
                </div>
              </Card>
            );
          })}
        </section>
      ) : null}

      {activeTab === 'devices' ? (
        <section aria-label="Approved and blocked devices" className="space-y-3">
          {devicesQuery.isLoading ? <LoadingBlock label="Loading devices..." /> : null}
          {devicesQuery.isError ? (
            <ErrorBlock
              message={getApiError(devicesQuery.error).message}
              onRetry={() => void devicesQuery.refetch()}
            />
          ) : null}
          {!devicesQuery.isLoading && !devicesQuery.isError && devices.length === 0 ? (
            <EmptyBlock
              icon={Laptop}
              title="No devices yet"
              text="Devices appear here after they are approved."
            />
          ) : null}
          {devices.map((device) => {
            const Icon = platformIcon(device.platform);
            const revoking =
              revokeDeviceMutation.isPending && revokeDeviceMutation.variables === device.id;
            return (
              <Card
                key={device.id}
                className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    <Icon className="size-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-semibold text-slate-900 dark:text-white">
                        {device.name}
                      </p>
                      <Badge tone={deviceTone[device.status] ?? 'neutral'}>{device.status}</Badge>
                      {device.current ? <Badge tone="brand">This device</Badge> : null}
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {platformLabel(device.platform)}
                      {device.ip ? ` · ${device.ip}` : ''}
                    </p>
                    <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                      Approved {formatDateTime(device.approvedAt)} · Last active{' '}
                      {formatDateTime(device.lastActiveAt)}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-400 dark:text-slate-500">
                      Device ID {device.deviceId}
                    </p>
                  </div>
                </div>
                {device.status === 'approved' && !device.current ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    className="self-start border-red-200 text-red-700 hover:bg-red-50 sm:self-auto dark:border-red-900/60 dark:text-red-300 dark:hover:bg-red-950/40"
                    onClick={() => handleRevokeDevice(device)}
                    disabled={revoking}
                  >
                    {revoking ? (
                      <Spinner className="size-4" />
                    ) : (
                      <Trash2 className="size-4" aria-hidden="true" />
                    )}
                    Revoke
                  </Button>
                ) : null}
              </Card>
            );
          })}
        </section>
      ) : null}

      {activeTab === 'sessions' ? (
        <section aria-label="Active sessions" className="space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {sessions.length} active {sessions.length === 1 ? 'session' : 'sessions'}. Signing out
              a session does not revoke the device itself.
            </p>
            <Button
              variant="secondary"
              size="sm"
              className="self-start sm:self-auto"
              onClick={handleLogoutOthers}
              disabled={otherSessions === 0 || logoutOthersMutation.isPending}
            >
              {logoutOthersMutation.isPending ? (
                <Spinner className="size-4" />
              ) : (
                <LogOut className="size-4" aria-hidden="true" />
              )}
              Sign out other sessions
            </Button>
          </div>

          {sessionsQuery.isLoading ? <LoadingBlock label="Loading sessions..." /> : null}
          {sessionsQuery.isError ? (
            <ErrorBlock
              message={getApiError(sessionsQuery.error).message}
              onRetry={() => void sessionsQuery.refetch()}
            />
          ) : null}
          {!sessionsQuery.isLoading && !sessionsQuery.isError && sessions.length === 0 ? (
            <EmptyBlock
              icon={LogOut}
              title="No active sessions"
              text="Sessions appear here while a device is signed in."
            />
          ) : null}
          {sessions.map((session) => {
            const Icon = Laptop;
            const revoking =
              revokeSessionMutation.isPending && revokeSessionMutation.variables === session.id;
            return (
              <Card
                key={session.id}
                className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                    <Icon className="size-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-semibold text-slate-900 dark:text-white">
                        {session.deviceName}
                      </p>
                      {session.current ? <Badge tone="brand">Current session</Badge> : null}
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {session.ip ? `IP ${session.ip} · ` : ''}Signed in{' '}
                      {formatDateTime(session.createdAt)}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Expires {formatDateTime(session.expiresAt)}
                    </p>
                  </div>
                </div>
                {!session.current ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    className="self-start sm:self-auto"
                    onClick={() => handleRevokeSession(session)}
                    disabled={revoking}
                  >
                    {revoking ? (
                      <Spinner className="size-4" />
                    ) : (
                      <LogOut className="size-4" aria-hidden="true" />
                    )}
                    Sign out
                  </Button>
                ) : null}
              </Card>
            );
          })}
        </section>
      ) : null}

      {activeTab === 'activity' ? (
        <section aria-label="Sign-in activity">
          {activityQuery.isLoading ? <LoadingBlock label="Loading activity history..." /> : null}
          {activityQuery.isError ? (
            <ErrorBlock
              message={getApiError(activityQuery.error).message}
              onRetry={() => void activityQuery.refetch()}
            />
          ) : null}
          {!activityQuery.isLoading && !activityQuery.isError && activity.length === 0 ? (
            <EmptyBlock
              icon={Activity}
              title="No activity yet"
              text="Sign-ins, device approvals and security changes are recorded here."
            />
          ) : null}
          {activity.length > 0 ? (
            <Card className="p-0">
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {activity.map((item: ActivityItem) => {
                  const style = activityStyles[item.event] ?? {
                    label: item.event,
                    tone: 'neutral' as const,
                  };
                  return (
                    <li key={item.id} className="flex items-start gap-3 p-4">
                      <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                        <Clock className="size-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">
                            {style.label}
                          </p>
                          <Badge tone={style.tone}>{item.event.replaceAll('_', ' ')}</Badge>
                        </div>
                        <p className="mt-1 break-words text-xs text-slate-500 dark:text-slate-400">
                          {item.detail || 'No extra detail'}
                        </p>
                        <p className="mt-1.5 text-[11px] text-slate-400 dark:text-slate-500">
                          {formatDateTime(item.createdAt)}
                          {item.deviceName ? ` · ${item.deviceName}` : ''}
                          {item.ip ? ` · ${item.ip}` : ''}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Card>
          ) : null}
        </section>
      ) : null}
    </>
  );
}
