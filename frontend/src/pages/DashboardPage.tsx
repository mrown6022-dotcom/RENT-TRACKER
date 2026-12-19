import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  Clock,
  FileBarChart,
  HandCoins,
  LayoutDashboard,
  Percent,
  PlusCircle,
  Receipt,
  Settings2,
  ShieldCheck,
  TrendingUp,
  UserPlus,
  UserX,
  Wallet,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { PageHeader } from '../components/ui/PageHeader';
import { StatCard } from '../components/ui/StatCard';
import { ErrorBlock, LoadingBlock } from '../components/ui/States';
import { useAuth } from '../features/auth/useAuth';
import * as dashboardApi from '../features/dashboard/dashboardApi';
import { getApiError } from '../lib/api/errors';
import {
  formatDate,
  formatMonth,
  formatMonthLetter,
  formatMonthShort,
  formatPKRCompact,
  formatPaisa,
  shiftMonth,
  todayDateInput,
} from '../lib/format';
import type { InvoiceStatus } from '../types/rental';

const statusTone: Record<InvoiceStatus, 'success' | 'warning' | 'danger' | 'neutral'> = {
  paid: 'success',
  partial: 'warning',
  overdue: 'danger',
  pending: 'neutral',
};

const statusLabel: Record<InvoiceStatus, string> = {
  paid: 'Paid',
  partial: 'Partial',
  overdue: 'Overdue',
  pending: 'Pending',
};

interface TooltipEntry {
  dataKey?: string | number;
  value?: string | number;
  color?: string;
  payload?: Record<string, unknown>;
}

interface PaisaTooltipProps {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string | number;
}

function PaisaTooltip({ active, payload, label }: PaisaTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const fullLabel = payload[0]?.payload?.full;
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900">
      <p className="mb-1 font-semibold text-slate-900 dark:text-white">
        {typeof fullLabel === 'string' ? fullLabel : String(label ?? '')}
      </p>
      {payload.map((entry) => (
        <p key={String(entry.dataKey)} className="flex items-center justify-between gap-4 py-0.5">
          <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
            <span
              className="inline-block size-2 rounded-full"
              style={{ backgroundColor: entry.color ?? '#94a3b8' }}
              aria-hidden="true"
            />
            {String(entry.dataKey) === 'expected' ? 'Expected' : 'Collected'}
          </span>
          <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
            {formatPaisa(Number(entry.value ?? 0) * 100)}
          </span>
        </p>
      ))}
    </div>
  );
}

const axisTick = { fontSize: 11, fill: '#64748b' };

const quickActions = [
  { label: 'Add payment', to: '/payments?new=1', icon: Wallet },
  { label: 'Add tenant', to: '/tenants?new=1', icon: UserPlus },
  { label: 'Add rental unit', to: '/units?new=1', icon: PlusCircle },
  { label: 'Adjust monthly rent', to: '/rent', icon: Settings2 },
  { label: 'Generate report', to: '/reports', icon: FileBarChart },
  { label: 'View unpaid tenants', to: '#unpaid-tenants', icon: UserX },
  { label: 'View login requests', to: '/devices', icon: ShieldCheck },
];

export function DashboardPage() {
  const { owner } = useAuth();
  const firstName = owner?.name.trim().split(/\s+/)[0] ?? '';
  const currentYear = Number(todayDateInput().slice(0, 4));
  const [year, setYear] = useState<number | undefined>(undefined);

  const dashboardQuery = useQuery({
    queryKey: ['dashboard', year ?? 'current'],
    queryFn: () => dashboardApi.getDashboard(year),
  });

  const data = dashboardQuery.data;

  const header = (
    <PageHeader
      title={firstName ? `Welcome back, ${firstName}` : 'Dashboard'}
      description={
        data
          ? `Rent overview for ${formatMonth(data.currentMonth)} · ${formatDate(data.today)}`
          : 'Rent overview for your property.'
      }
      actions={
        <Link
          to="/payments?new=1"
          className="inline-flex h-9 items-center justify-center gap-2 rounded-xl bg-brand-700 px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-800"
        >
          <Wallet className="size-4" aria-hidden="true" />
          Record payment
        </Link>
      }
    />
  );

  if (dashboardQuery.isLoading) {
    return (
      <>
        {header}
        <LoadingBlock label="Loading your rent overview..." />
      </>
    );
  }

  if (!data) {
    return (
      <>
        {header}
        <ErrorBlock
          message={getApiError(dashboardQuery.error).message}
          onRetry={() => void dashboardQuery.refetch()}
        />
      </>
    );
  }

  const current = data.current;
  const previousMonth = shiftMonth(data.currentMonth, -1);
  const monthlySeries = data.trailing12Months.map((point) => ({
    short: formatMonthShort(point.month),
    full: formatMonth(point.month),
    expected: point.expectedPaisa / 100,
    collected: point.collectedPaisa / 100,
  }));
  const yearlySeries = data.yearlyIncome.months.map((point) => ({
    short: formatMonthLetter(point.month),
    full: formatMonth(point.month),
    expected: point.expectedPaisa / 100,
    collected: point.collectedPaisa / 100,
  }));
  const yearOptions = Array.from({ length: 6 }, (_, index) => currentYear - 4 + index);

  return (
    <>
      {header}

      <section aria-label="Quick actions" className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
        {quickActions.map((action) =>
          action.to.startsWith('#') ? (
            <a
              key={action.label}
              href={action.to}
              className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-brand-300 hover:bg-brand-50/60 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-brand-800 dark:hover:bg-brand-950/30"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                <action.icon className="size-4" aria-hidden="true" />
              </span>
              <span className="leading-tight">{action.label}</span>
            </a>
          ) : (
            <Link
              key={action.label}
              to={action.to}
              className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-brand-300 hover:bg-brand-50/60 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-brand-800 dark:hover:bg-brand-950/30"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                <action.icon className="size-4" aria-hidden="true" />
              </span>
              <span className="leading-tight">{action.label}</span>
            </Link>
          ),
        )}
      </section>

      <section aria-label="Rent overview" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Expected rent"
          value={formatPaisa(current.expectedPaisa)}
          hint={`${formatMonth(data.currentMonth)} · ${current.invoiceCount} invoice${current.invoiceCount === 1 ? '' : 's'}`}
          icon={Receipt}
          tone="brand"
        />
        <StatCard
          label="Collected rent"
          value={formatPaisa(current.collectedPaisa)}
          hint={`${current.paidCount} fully paid${current.partialCount > 0 ? ` · ${current.partialCount} partial` : ''}`}
          icon={HandCoins}
          tone="success"
        />
        <StatCard
          label="Outstanding rent"
          value={formatPaisa(current.outstandingPaisa)}
          hint={`${current.pendingCount} pending · ${current.overdueCount} overdue`}
          icon={Clock}
          tone="warning"
        />
        <StatCard
          label="Collection rate"
          value={current.collectionRate === null ? '—' : `${current.collectionRate}%`}
          hint="Collected ÷ expected this month"
          icon={Percent}
          tone="brand"
        />
      </section>

      <section aria-label="Property overview" className="mt-4 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Previous month outstanding
          </p>
          <p className="mt-1.5 text-lg font-bold tabular-nums text-slate-900 dark:text-white">
            {formatPaisa(data.previousMonthOutstandingPaisa)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {formatMonth(previousMonth)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Overdue payments</p>
          <p className="mt-1.5 text-lg font-bold tabular-nums text-slate-900 dark:text-white">
            {formatPaisa(data.overdueAmountPaisa)}
          </p>
          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
            {data.overdueCount > 0 ? (
              <AlertTriangle className="size-3 text-red-500" aria-hidden="true" />
            ) : null}
            {data.overdueCount} overdue invoice{data.overdueCount === 1 ? '' : 's'}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Active tenants</p>
          <p className="mt-1.5 text-lg font-bold tabular-nums text-slate-900 dark:text-white">
            {data.activeTenants}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Rent roll {formatPKRCompact(data.monthlyRentRollPaisa)} / month
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Occupancy</p>
          <p className="mt-1.5 text-lg font-bold tabular-nums text-slate-900 dark:text-white">
            {data.occupiedUnits} occupied · {data.vacantUnits} vacant
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {data.totalUnits} active unit{data.totalUnits === 1 ? '' : 's'}
          </p>
        </Card>
      </section>

      <section className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-white">Monthly rent collection</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Last 12 months · expected vs collected
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-slate-300 dark:bg-slate-600" aria-hidden="true" />
                Expected
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-brand-600" aria-hidden="true" />
                Collected
              </span>
            </div>
          </div>
          <div className="mt-4 h-64 w-full" aria-label="Monthly rent collection chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlySeries} margin={{ top: 4, right: 4, bottom: 0, left: -8 }} barGap={3}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="short" tick={axisTick} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                <YAxis
                  tick={axisTick}
                  tickLine={false}
                  axisLine={false}
                  width={64}
                  tickFormatter={(value: number) => `Rs ${Math.round(value / 1000)}k`}
                />
                <Tooltip content={<PaisaTooltip />} cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }} />
                <Bar dataKey="expected" fill="#cbd5e1" radius={[4, 4, 0, 0]} maxBarSize={18} />
                <Bar dataKey="collected" fill="#059669" radius={[4, 4, 0, 0]} maxBarSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-white">Yearly rental income</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {formatPaisa(data.yearlyIncome.totals.collectedPaisa)} collected in {data.yearlyIncome.year}
              </p>
            </div>
            <select
              aria-label="Income year"
              value={data.yearlyIncome.year}
              onChange={(event) => setYear(Number(event.target.value))}
              className="h-9 rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-900 outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              {[...new Set([...yearOptions, data.yearlyIncome.year])]
                .sort((a, b) => a - b)
                .map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
            </select>
          </div>
          <div className="mt-4 h-44 w-full" aria-label="Yearly rental income chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={yearlySeries} margin={{ top: 4, right: 4, bottom: 0, left: -8 }}>
                <defs>
                  <linearGradient id="dashboardIncomeFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#10b981" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="short" tick={axisTick} tickLine={false} axisLine={false} interval={0} />
                <YAxis
                  tick={axisTick}
                  tickLine={false}
                  axisLine={false}
                  width={56}
                  tickFormatter={(value: number) => `Rs ${Math.round(value / 1000)}k`}
                />
                <Tooltip content={<PaisaTooltip />} />
                <Area
                  type="monotone"
                  dataKey="collected"
                  stroke="#059669"
                  strokeWidth={2}
                  fill="url(#dashboardIncomeFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-center dark:border-slate-800">
            <div>
              <dt className="text-[11px] text-slate-500 dark:text-slate-400">Expected</dt>
              <dd className="text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                {formatPaisa(data.yearlyIncome.totals.expectedPaisa)}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-slate-500 dark:text-slate-400">Collected</dt>
              <dd className="text-xs font-bold tabular-nums text-brand-700 dark:text-brand-300">
                {formatPaisa(data.yearlyIncome.totals.collectedPaisa)}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-slate-500 dark:text-slate-400">Rate</dt>
              <dd className="text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                {data.yearlyIncome.totals.collectionRate === null
                  ? '—'
                  : `${data.yearlyIncome.totals.collectionRate}%`}
              </dd>
            </div>
          </dl>
        </Card>
      </section>

      <section className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card id="unpaid-tenants" className="scroll-mt-24 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-white">Unpaid tenants</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Outstanding rent across unpaid invoices up to {formatMonth(data.currentMonth)}
              </p>
            </div>
            <Link to="/rent" className="text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300">
              Open monthly rent
            </Link>
          </div>

          {data.unpaidTenants.length === 0 ? (
            <div className="mt-4 flex items-center gap-3 rounded-xl border border-dashed border-green-300 bg-green-50/50 p-4 text-sm text-green-800 dark:border-green-900/60 dark:bg-green-950/20 dark:text-green-200">
              <HandCoins className="size-5 shrink-0" aria-hidden="true" />
              All tenants are up to date — no outstanding rent.
            </div>
          ) : (
            <ul className="mt-4 space-y-3">
              {data.unpaidTenants.map((item) => (
                <li
                  key={item.tenancyId}
                  className="flex flex-col gap-3 rounded-xl border border-slate-100 p-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-sm font-bold text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
                      {item.tenantName.charAt(0).toUpperCase() || '?'}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {item.tenantName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {item.unitName} ({item.unitNumber}){item.tenantPhone ? ` · ${item.tenantPhone}` : ''}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1">
                        {item.unpaidMonths.map((month) => (
                          <span
                            key={month}
                            className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                          >
                            {formatMonthShort(month)}
                          </span>
                        ))}
                        {item.hasOverdue ? <Badge tone="danger">Overdue</Badge> : null}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
                    <p className="text-base font-bold tabular-nums text-slate-900 dark:text-white">
                      {formatPaisa(item.totalOutstandingPaisa)}
                    </p>
                    <Link
                      to={`/payments?new=1&tenancyId=${encodeURIComponent(item.tenancyId)}`}
                      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-brand-700 px-2.5 text-[11px] font-semibold text-white transition hover:bg-brand-800"
                    >
                      <Wallet className="size-3.5" aria-hidden="true" /> Record payment
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="space-y-4">
          <Card>
            <div className="flex items-center gap-2">
              <CalendarClock className="size-4 text-brand-700 dark:text-brand-400" aria-hidden="true" />
              <h2 className="font-semibold text-slate-900 dark:text-white">Upcoming rent due</h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Unpaid invoices due in the next 30 days
            </p>
            {data.upcomingDueDates.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-slate-200 p-3 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                No rent due in the next 30 days.
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {data.upcomingDueDates.map((item) => (
                  <li key={item.invoiceId} className="flex items-start justify-between gap-2 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900 dark:text-white">{item.tenantName}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {formatMonth(item.billingMonth)} · due {formatDate(item.dueDate)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold tabular-nums text-slate-900 dark:text-white">
                        {formatPaisa(item.balancePaisa)}
                      </p>
                      <Badge tone={statusTone[item.status]}>{statusLabel[item.status]}</Badge>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <div className="flex items-center gap-2">
              <TrendingUp className="size-4 text-brand-700 dark:text-brand-400" aria-hidden="true" />
              <h2 className="font-semibold text-slate-900 dark:text-white">Upcoming rent increases</h2>
            </div>
            {data.upcomingIncreases.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-slate-200 p-3 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                No scheduled rent increases yet.{' '}
                <Link to="/rent-increases" className="font-semibold text-brand-700 underline underline-offset-2 dark:text-brand-300">
                  Set up an increase policy
                </Link>
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {data.upcomingIncreases.map((item) => (
                  <li key={item.id} className="flex items-start justify-between gap-2 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900 dark:text-white">{item.tenantName}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {item.unitName} · effective {formatDate(item.nextEffectiveDate)}
                      </p>
                    </div>
                    <p className="shrink-0 font-semibold tabular-nums text-slate-900 dark:text-white">
                      {formatPaisa(item.newRentPaisa)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </section>

      <Card className="mt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <LayoutDashboard className="size-4 text-brand-700 dark:text-brand-400" aria-hidden="true" />
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-white">Recent payment activity</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Latest recorded payments</p>
            </div>
          </div>
          <Link to="/payments" className="text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300">
            All payments
          </Link>
        </div>
        {data.recentPayments.length === 0 ? (
          <div className="mt-4 flex flex-col items-start gap-3 rounded-xl border border-dashed border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No payments recorded yet. Record your first rent payment to see it here.
            </p>
            <Link
              to="/payments?new=1"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-brand-700 px-3 text-xs font-semibold text-white transition hover:bg-brand-800"
            >
              <Wallet className="size-4" aria-hidden="true" /> Record payment
            </Link>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {data.recentPayments.map((payment) => (
              <li key={payment.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                    <Wallet className="size-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {payment.tenantName}
                      <span className="ml-2 font-mono text-[11px] font-medium text-slate-400 dark:text-slate-500">
                        {payment.receiptNumber}
                      </span>
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {payment.unitName} · {formatDate(payment.paidAt)} · {payment.method.replaceAll('_', ' ')}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {payment.status === 'reversed' ? <Badge tone="danger">Reversed</Badge> : null}
                  <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                    {formatPaisa(payment.amountPaisa)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {data.activeTenants === 0 ? (
        <Card className="mt-5 border-brand-100 bg-brand-50/60 dark:border-brand-900/50 dark:bg-brand-950/30">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-white">Set up your rental</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Add a tenant to a vacant unit to start tracking monthly rent, payments and reports.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                to="/units"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <Building2 className="size-4" aria-hidden="true" /> Rental units
              </Link>
              <Link
                to="/tenants?new=1"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-700 px-3 text-xs font-semibold text-white transition hover:bg-brand-800"
              >
                <UserPlus className="size-4" aria-hidden="true" /> Add tenant
              </Link>
            </div>
          </div>
        </Card>
      ) : null}
    </>
  );
}
