import { ArrowLeft, Construction } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { navItems } from '../layouts/navigation';

export function PlaceholderPage() {
  const { pathname } = useLocation();
  const item = navItems.find((nav) => nav.path === pathname);
  const title = item?.label ?? 'Module';
  const phase = item?.phase ?? 3;
  const Icon = item?.icon ?? Construction;

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-2 py-10 text-center sm:py-16">
      <div className="flex size-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
        <Icon className="size-8" aria-hidden="true" />
      </div>
      <Badge tone="warning" className="mt-5">
        Planned for Phase {phase}
      </Badge>
      <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
        {title}
      </h1>
      <p className="mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
        This rental module is not implemented yet. The route, navigation and secure layout are
        ready — the business logic arrives in Phase {phase}.
      </p>

      <Card className="mt-6 w-full text-left">
        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
          Available now (Phase 2)
        </p>
        <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-400">
          <li>Single-owner sign-in with lockout protection and rotating sessions</li>
          <li>New-device approval, device revocation and login activity history</li>
          <li>Account settings, password change and recovery-key management</li>
        </ul>
      </Card>

      <Link
        to="/dashboard"
        className="mt-6 inline-flex h-10 items-center gap-2 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white transition hover:bg-brand-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to dashboard
      </Link>
    </div>
  );
}
