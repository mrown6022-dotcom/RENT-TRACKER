import { Building2, ShieldCheck, Wallet } from 'lucide-react';
import type { ReactNode } from 'react';
import { ThemeToggle } from '../components/ui/ThemeToggle';

interface AuthLayoutProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}

const highlights = [
  {
    icon: ShieldCheck,
    title: 'Owner-only access',
    text: 'New devices need approval from an approved device before any rent data is visible.',
  },
  {
    icon: Building2,
    title: 'Built for your house',
    text: 'Ground floor and first floor rental units in one private workspace.',
  },
  {
    icon: Wallet,
    title: 'Clear PKR records',
    text: 'Monthly rent, partial payments and outstanding balances tracked accurately.',
  },
];

export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <div className="flex min-h-dvh bg-slate-50 dark:bg-slate-950 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <aside className="relative hidden overflow-hidden bg-brand-900 p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div
          className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-brand-500/25 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-32 -left-20 size-96 rounded-full bg-emerald-400/15 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-white text-base font-extrabold text-brand-800">
            R
          </div>
          <div>
            <p className="text-sm font-bold tracking-[0.18em]">ROMA</p>
            <p className="text-xs text-brand-200">Rent Owner Management App</p>
          </div>
        </div>

        <div className="relative max-w-md">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-300">
            Private rent tracking
          </p>
          <h2 className="mt-3 text-3xl font-bold leading-tight tracking-tight xl:text-4xl">
            Your double-storey house, managed with clarity.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-brand-100/80">
            One secure workspace for rent collection, tenant records and monthly reports — built for
            desktop and mobile.
          </p>

          <ul className="mt-8 space-y-5">
            {highlights.map((item) => (
              <li key={item.title} className="flex gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/10">
                  <item.icon className="size-4.5 text-brand-200" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold">{item.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-brand-100/70">{item.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-brand-200/60">
          Single owner · Approved devices only · Pakistan Standard Time
        </p>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between px-4 py-4 sm:px-8 sm:py-6">
          <div className="flex items-center gap-2.5 lg:invisible">
            <div className="flex size-9 items-center justify-center rounded-xl bg-brand-700 text-sm font-extrabold text-white">
              R
            </div>
            <div>
              <p className="text-sm font-bold tracking-wide text-slate-900 dark:text-white">ROMA</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Rent Management</p>
            </div>
          </div>
          <ThemeToggle />
        </div>

        <div className="flex flex-1 items-center justify-center px-4 pb-10 sm:px-8">
          <div className="w-full max-w-md">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              {title}
            </h1>
            {subtitle ? (
              <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                {subtitle}
              </p>
            ) : null}
            <div className="mt-6">{children}</div>
            {footer ? <div className="mt-6">{footer}</div> : null}
          </div>
        </div>
      </main>
    </div>
  );
}
