import { Bell, Menu } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ThemeToggle } from '../components/ui/ThemeToggle';
import { useAuth } from '../features/auth/useAuth';
import { usePendingRequestsCount } from '../features/devices/usePendingRequestsCount';
import { useHealth } from '../features/system/useHealth';

interface HeaderProps {
  onMenuClick: () => void;
}

export function Header({ onMenuClick }: HeaderProps) {
  const { owner } = useAuth();
  const health = useHealth();
  const pendingCount = usePendingRequestsCount();

  const status = health.isPending ? 'checking' : health.isError ? 'offline' : 'online';
  const statusLabel =
    status === 'online' ? 'API online' : status === 'offline' ? 'API offline' : 'Checking API';
  const statusDot =
    status === 'online' ? 'bg-green-500' : status === 'offline' ? 'bg-red-500' : 'bg-amber-400';

  const initial = owner?.name.trim().charAt(0).toUpperCase() || 'O';

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-1.5 border-b border-slate-200 bg-white/80 px-3 backdrop-blur supports-[backdrop-filter]:bg-white/70 sm:gap-2 sm:px-6 lg:px-8 dark:border-slate-800 dark:bg-slate-900/80 dark:supports-[backdrop-filter]:bg-slate-900/70">
      <button
        type="button"
        onClick={onMenuClick}
        className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
        aria-label="Open navigation"
      >
        <Menu className="size-5" aria-hidden="true" />
      </button>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">ROMA</p>
        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
          {owner ? `Owner · ${owner.name}` : 'Owner workspace'}
        </p>
      </div>

      <div
        className="hidden items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 md:flex dark:border-slate-700 dark:bg-slate-950/40 dark:text-slate-300"
        title={statusLabel}
      >
        <span className={`size-2 rounded-full ${statusDot}`} aria-hidden="true" />
        <span>{statusLabel}</span>
      </div>

      <Link
        to="/devices"
        className="relative inline-flex size-10 shrink-0 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        aria-label={
          pendingCount > 0
            ? `Device requests, ${pendingCount} pending`
            : 'Devices and access'
        }
        title={pendingCount > 0 ? `${pendingCount} pending device request(s)` : 'Devices & access'}
      >
        <Bell className="size-5" aria-hidden="true" />
        {pendingCount > 0 ? (
          <span className="absolute right-1 top-1 inline-flex min-w-4.5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-4 text-white">
            {pendingCount > 9 ? '9+' : pendingCount}
          </span>
        ) : null}
      </Link>

      <ThemeToggle />

      <Link
        to="/settings"
        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-700 text-xs font-bold text-white transition hover:bg-brand-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
        title={owner ? `${owner.name} · Account settings` : 'Account settings'}
        aria-label="Account settings"
      >
        {initial}
      </Link>
    </header>
  );
}
