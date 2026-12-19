import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Clock, Loader2, MonitorSmartphone, RefreshCw, ShieldX } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import * as authApi from '../features/auth/authApi';
import { AuthLayout } from '../layouts/AuthLayout';
import { getApiError } from '../lib/api/errors';
import { formatDateTime } from '../lib/format';
import type { PendingDeviceStatus } from '../types/auth';
import { clearPendingApproval, readPendingApproval } from '../features/auth/pendingStorage';

type ViewStatus = PendingDeviceStatus | 'offline' | 'loading';

export function DevicePendingPage() {
  const navigate = useNavigate();
  const [pending] = useState(() => readPendingApproval());

  const statusQuery = useQuery({
    queryKey: ['auth', 'device-status', pending?.pendingToken ?? 'none'],
    enabled: Boolean(pending),
    retry: false,
    refetchInterval: (query) => {
      const dataStatus = query.state.data?.status;
      if (dataStatus && dataStatus !== 'pending') {
        return false;
      }
      if (query.state.error) {
        const code = getApiError(query.state.error).code;
        if (code === 'TOKEN_EXPIRED' || code === 'TOKEN_INVALID' || code === 'UNAUTHORIZED') {
          return false;
        }
      }
      return 5_000;
    },
    queryFn: () => {
      if (!pending) {
        throw new Error('No pending approval');
      }
      return authApi.getDeviceStatus(pending.pendingToken);
    },
  });

  function backToLogin(): void {
    clearPendingApproval();
    navigate('/login', { replace: true });
  }

  if (!pending) {
    return (
      <AuthLayout
        title="No pending device request"
        subtitle="Start signing in from this device and, if it is not approved yet, an approval request will be created for the owner."
      >
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <Button className="w-full" onClick={() => navigate('/login', { replace: true })}>
            Go to sign in
          </Button>
        </div>
      </AuthLayout>
    );
  }

  const tokenError = statusQuery.isError ? getApiError(statusQuery.error) : null;
  const tokenRejected =
    tokenError?.code === 'TOKEN_EXPIRED' ||
    tokenError?.code === 'TOKEN_INVALID' ||
    tokenError?.code === 'UNAUTHORIZED';

  let viewStatus: ViewStatus;
  if (tokenRejected) {
    viewStatus = 'expired';
  } else if (statusQuery.isError) {
    viewStatus = 'offline';
  } else if (statusQuery.data) {
    viewStatus = statusQuery.data.status;
  } else {
    viewStatus = 'loading';
  }

  return (
    <AuthLayout
      title="Device approval"
      subtitle="ROMA only opens rental records on devices the owner has approved. This browser stays locked until the request is approved."
    >
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-700 dark:bg-slate-950/60">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-slate-600 shadow-sm dark:bg-slate-900 dark:text-slate-300">
            <MonitorSmartphone className="size-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
              {pending.deviceName}
            </p>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              Requested from this browser
            </p>
          </div>
        </div>

        {viewStatus === 'loading' ? (
          <div className="mt-6 flex flex-col items-center gap-3 py-6 text-center">
            <Loader2 className="size-7 animate-spin text-brand-600" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
              Checking approval status...
            </p>
          </div>
        ) : null}

        {viewStatus === 'pending' ? (
          <div className="mt-6">
            <div className="flex flex-col items-center text-center">
              <div className="flex size-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-900/40 dark:text-amber-300">
                <Clock className="size-7" aria-hidden="true" />
              </div>
              <h2 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">
                Waiting for owner approval
              </h2>
              <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                Open ROMA on a device that is already approved, go to{' '}
                <strong className="font-semibold text-slate-700 dark:text-slate-200">
                  Devices &amp; access
                </strong>{' '}
                and approve this request. This page checks automatically every 5 seconds.
              </p>
              <p className="mt-3 text-xs text-slate-400 dark:text-slate-500">
                Request expires {formatDateTime(pending.expiresAt)} (PKT)
              </p>
            </div>

            <div className="mt-6 grid gap-2 sm:grid-cols-2">
              <Button
                variant="secondary"
                onClick={() => void statusQuery.refetch()}
                disabled={statusQuery.isFetching}
              >
                <RefreshCw
                  className={`size-4 ${statusQuery.isFetching ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                Check now
              </Button>
              <Button variant="ghost" onClick={backToLogin}>
                Cancel request
              </Button>
            </div>
          </div>
        ) : null}

        {viewStatus === 'approved' ? (
          <div className="mt-6">
            <div className="flex flex-col items-center text-center">
              <div className="flex size-14 items-center justify-center rounded-2xl bg-green-50 text-green-600 dark:bg-green-900/40 dark:text-green-300">
                <CheckCircle2 className="size-7" aria-hidden="true" />
              </div>
              <h2 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">
                Device approved
              </h2>
              <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                This browser is now an approved device. Sign in to open your dashboard.
              </p>
            </div>
            <Button className="mt-6 w-full" onClick={backToLogin}>
              Continue to sign in
            </Button>
          </div>
        ) : null}

        {viewStatus === 'rejected' ? (
          <div className="mt-6">
            <div className="flex flex-col items-center text-center">
              <div className="flex size-14 items-center justify-center rounded-2xl bg-red-50 text-red-600 dark:bg-red-900/40 dark:text-red-300">
                <ShieldX className="size-7" aria-hidden="true" />
              </div>
              <h2 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">
                Request rejected
              </h2>
              <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                The owner declined this device. Sign in from an approved device to manage devices,
                or recover the account with your recovery key to approve this browser.
              </p>
            </div>
            <div className="mt-6 grid gap-2 sm:grid-cols-2">
              <Button variant="secondary" onClick={backToLogin}>
                Back to sign in
              </Button>
              <Button
                onClick={() => {
                  clearPendingApproval();
                  navigate('/recover');
                }}
              >
                Account recovery
              </Button>
            </div>
          </div>
        ) : null}

        {viewStatus === 'expired' ? (
          <div className="mt-6">
            <Alert tone="warning">
              This approval request has expired. Sign in again from this browser to create a new
              request.
            </Alert>
            <Button className="mt-4 w-full" onClick={backToLogin}>
              Back to sign in
            </Button>
          </div>
        ) : null}

        {viewStatus === 'offline' ? (
          <div className="mt-6">
            <Alert tone="warning">
              Cannot reach the approval service right now. Check your connection — ROMA keeps
              checking automatically.
            </Alert>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <Button variant="secondary" onClick={() => void statusQuery.refetch()}>
                Try again
              </Button>
              <Button variant="ghost" onClick={backToLogin}>
                Cancel request
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </AuthLayout>
  );
}
