import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  FileText,
  HandCoins,
  Loader2,
  Percent,
  PlusCircle,
  ReceiptText,
  Settings2,
  Wallet,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { Alert } from '../components/ui/Alert';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/PageHeader';
import { Spinner } from '../components/ui/Spinner';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '../components/ui/States';
import { StatCard } from '../components/ui/StatCard';
import * as rentApi from '../features/rent/rentApi';
import * as advanceApi from '../features/payments/advanceApi';
import { getApiError } from '../lib/api/errors';
import {
  currentMonthInput,
  formatDate,
  formatMonth,
  formatPaisa,
  rupeesToPaisa,
  shiftMonth,
} from '../lib/format';
import type { InvoiceDetail, InvoiceStatus, InvoiceView } from '../types/rental';

const statusTone: Record<InvoiceStatus, 'success' | 'warning' | 'danger' | 'brand' | 'neutral'> = {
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

const adjustSchema = z.object({
  expected: z.number({ message: 'Enter the corrected rent' }).min(0, 'Rent cannot be negative').max(1_000_000_000),
  reason: z.string().trim().min(2, 'A reason is required').max(300),
});
type AdjustValues = z.infer<typeof adjustSchema>;

function AdjustInvoiceModal({
  invoice,
  onClose,
}: {
  invoice: InvoiceView | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AdjustValues>({
    resolver: zodResolver(adjustSchema),
    defaultValues: { expected: 0, reason: '' },
  });
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    if (invoice) {
      reset({ expected: invoice.expectedPaisa / 100, reason: '' });
    }
  }, [invoice, reset]);

  const mutation = useMutation({
    mutationFn: (values: AdjustValues) =>
      rentApi.adjustInvoice(invoice?.id ?? '', {
        expectedPaisa: rupeesToPaisa(values.expected),
        reason: values.reason,
      }),
    onMutate: () => setServerError(null),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['invoices'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      onClose();
    },
    onError: (error) => setServerError(getApiError(error).message),
  });

  return (
    <Modal
      open={Boolean(invoice)}
      title={`Adjust rent for ${invoice ? formatMonth(invoice.billingMonth) : ''}`}
      description="Changes the expected rent for this month only. Existing payments are not modified."
      onClose={onClose}
    >
      {invoice ? (
        <form
          className="space-y-4"
          onSubmit={handleSubmit((values) => {
            if (!invoice) return;
            mutation.mutate(values);
          })}
          noValidate
        >
          {serverError ? <Alert tone="error">{serverError}</Alert> : null}
          <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-950/40 dark:text-slate-300">
            {invoice.tenantName} · {invoice.unitName} · currently {formatPaisa(invoice.expectedPaisa)} expected,{' '}
            {formatPaisa(invoice.paidPaisa)} collected.
          </div>
          <Input
            label="Corrected expected rent (PKR)"
            type="number"
            min={0}
            step="1"
            error={errors.expected?.message}
            {...register('expected', { valueAsNumber: true })}
          />
          <Input
            label="Reason for adjustment"
            placeholder="e.g. Water damage discount"
            error={errors.reason?.message}
            {...register('reason')}
          />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
              Save adjustment
            </Button>
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
          </div>
        </form>
      ) : null}
    </Modal>
  );
}

function InvoiceDetailModal({
  invoiceId,
  onClose,
}: {
  invoiceId: string | null;
  onClose: () => void;
}) {
  const detailQuery = useQuery({
    queryKey: ['invoice', invoiceId],
    queryFn: () => rentApi.getInvoice(invoiceId ?? ''),
    enabled: Boolean(invoiceId),
  });
  const invoice: InvoiceDetail | undefined = detailQuery.data;

  return (
    <Modal
      open={Boolean(invoiceId)}
      title={invoice ? `Invoice · ${formatMonth(invoice.billingMonth)}` : 'Invoice details'}
      description={invoice ? `${invoice.tenantName} · ${invoice.unitName}` : undefined}
      onClose={onClose}
      size="lg"
    >
      {detailQuery.isLoading ? (
        <div className="flex items-center gap-2 py-6 text-sm text-slate-500">
          <Spinner className="size-4" /> Loading invoice...
        </div>
      ) : null}
      {detailQuery.isError ? (
        <ErrorBlock message={getApiError(detailQuery.error).message} onRetry={() => void detailQuery.refetch()} />
      ) : null}
      {invoice ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={statusTone[invoice.status]}>{statusLabel[invoice.status]}</Badge>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Due {formatDate(invoice.dueDate)} · expected {formatPaisa(invoice.expectedPaisa)}
            </span>
          </div>
          <dl className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center dark:bg-slate-950/40">
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Expected</dt>
              <dd className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">{formatPaisa(invoice.expectedPaisa)}</dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Collected</dt>
              <dd className="mt-0.5 text-sm font-bold text-green-700 dark:text-green-400">{formatPaisa(invoice.paidPaisa)}</dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Balance</dt>
              <dd className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">{formatPaisa(invoice.balancePaisa)}</dd>
            </div>
          </dl>

          {invoice.notes ? <p className="text-sm text-slate-600 dark:text-slate-300">Notes: {invoice.notes}</p> : null}
          {invoice.adjustmentReason ? (
            <p className="text-sm text-amber-700 dark:text-amber-300">Adjustment: {invoice.adjustmentReason}</p>
          ) : null}

          <div>
            <h3 className="mb-2 text-sm font-semibold text-slate-900 dark:text-white">Payments applied</h3>
            {invoice.allocations.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">No payments have been applied to this invoice yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {invoice.allocations.map((allocation) => (
                  <li key={allocation.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm">
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white">{allocation.receiptNumber}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {formatDate(allocation.paidAt)} · {allocation.method.replaceAll('_', ' ')}
                      </p>
                    </div>
                    <span className="font-semibold text-slate-900 dark:text-white">{formatPaisa(allocation.amountPaisa)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

function InvoiceActions({
  invoice,
  onAdjust,
  onDetails,
}: {
  invoice: InvoiceView;
  onAdjust: (invoice: InvoiceView) => void;
  onDetails: (invoice: InvoiceView) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Link
        to={`/payments?new=1&tenancyId=${encodeURIComponent(invoice.tenancyId)}&billingMonth=${encodeURIComponent(invoice.billingMonth)}`}
        className="inline-flex h-8 items-center gap-1 rounded-lg bg-brand-700 px-2.5 text-[11px] font-semibold text-white transition hover:bg-brand-800"
      >
        <Wallet className="size-3.5" aria-hidden="true" /> Pay
      </Link>
      <button
        type="button"
        onClick={() => onAdjust(invoice)}
        className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        <Settings2 className="size-3.5" aria-hidden="true" /> Adjust
      </button>
      <button
        type="button"
        onClick={() => onDetails(invoice)}
        className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        <FileText className="size-3.5" aria-hidden="true" /> Details
      </button>
    </div>
  );
}

export function RentPage() {
  const queryClient = useQueryClient();
  const [month, setMonth] = useState(currentMonthInput());
  const [statusFilter, setStatusFilter] = useState<'all' | InvoiceStatus>('all');
  const [adjusting, setAdjusting] = useState<InvoiceView | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [generateMessage, setGenerateMessage] = useState<string | null>(null);

  const invoicesQuery = useQuery({
    queryKey: ['invoices', month],
    queryFn: () => rentApi.listInvoices({ month }),
  });

  // Fetch advance credits for all tenancies
  const advancesQuery = useQuery({
    queryKey: ['advances'],
    queryFn: () => advanceApi.listAdvances(),
  });

  const generateMutation = useMutation({
    mutationFn: () => rentApi.generateInvoices(month),
    onSuccess: (result) => {
      setGenerateMessage(
        `Invoices for ${formatMonth(month)}: ${result.created} created, ${result.existing} already existed${
          result.skipped > 0 ? `, ${result.skipped} skipped` : ''
        }.`,
      );
      void queryClient.invalidateQueries({ queryKey: ['invoices'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const data = invoicesQuery.data;
  const invoices = data?.invoices ?? [];
  const totals = data?.totals;
  const filtered = statusFilter === 'all' ? invoices : invoices.filter((invoice) => invoice.status === statusFilter);

  const filterTabs: Array<{ key: 'all' | InvoiceStatus; label: string; count: number }> = [
    { key: 'all', label: 'All', count: invoices.length },
    { key: 'pending', label: 'Pending', count: totals?.pendingCount ?? 0 },
    { key: 'partial', label: 'Partial', count: totals?.partialCount ?? 0 },
    { key: 'overdue', label: 'Overdue', count: totals?.overdueCount ?? 0 },
    { key: 'paid', label: 'Paid', count: totals?.paidCount ?? 0 },
  ];

  return (
    <>
      <PageHeader
        title="Monthly rent"
        description="Expected rent, collections and outstanding balances for each billing month."
        actions={
          <Button size="sm" onClick={() => generateMutation.mutate()} disabled={generateMutation.isPending}>
            {generateMutation.isPending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <PlusCircle className="size-4" aria-hidden="true" />
            )}
            Generate invoices
          </Button>
        }
      />

      <Card className="mb-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))}>
              <ChevronLeft className="size-4" aria-hidden="true" />
            </Button>
            <div className="flex items-center gap-2">
              <CalendarDays className="size-4 text-brand-700 dark:text-brand-400" aria-hidden="true" />
              <input
                type="month"
                value={month}
                onChange={(event) => setMonth(event.target.value || currentMonthInput())}
                aria-label="Billing month"
                className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <Button variant="secondary" size="sm" aria-label="Next month" onClick={() => setMonth(shiftMonth(month, 1))}>
              <ChevronRight className="size-4" aria-hidden="true" />
            </Button>
            {month !== currentMonthInput() ? (
              <Button variant="ghost" size="sm" onClick={() => setMonth(currentMonthInput())}>
                This month
              </Button>
            ) : null}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Billing month {formatMonth(month)} · rent invoices are unique per tenancy and month.
          </p>
        </div>

        {generateMessage ? (
          <Alert tone="success" className="mt-4">
            <div className="flex items-start justify-between gap-3">
              <span>{generateMessage}</span>
              <button
                type="button"
                onClick={() => setGenerateMessage(null)}
                className="shrink-0 text-xs font-semibold underline underline-offset-2"
              >
                Dismiss
              </button>
            </div>
          </Alert>
        ) : null}
        {generateMutation.isError ? (
          <Alert tone="error" className="mt-4">{getApiError(generateMutation.error).message}</Alert>
        ) : null}
      </Card>

      {totals ? (
        <section aria-label="Rent totals" className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Expected rent"
            value={formatPaisa(totals.expectedPaisa)}
            hint={`${totals.count} invoice${totals.count === 1 ? '' : 's'} for ${formatMonth(month)}`}
            icon={CircleDollarSign}
            tone="brand"
          />
          <StatCard
            label="Collected"
            value={formatPaisa(totals.collectedPaisa)}
            hint={`${totals.paidCount} fully paid`}
            icon={HandCoins}
            tone="success"
          />
          <StatCard
            label="Outstanding"
            value={formatPaisa(totals.outstandingPaisa)}
            hint={`${totals.overdueCount} overdue · ${totals.partialCount} partial`}
            icon={ReceiptText}
            tone="warning"
          />
          <StatCard
            label="Collection rate"
            value={totals.collectionRate === null ? '—' : `${totals.collectionRate}%`}
            hint="Collected / expected"
            icon={Percent}
            tone="brand"
          />
        </section>
      ) : null}

      {/* Advance Credit Section */}
      {advancesQuery.data && advancesQuery.data.items.length > 0 ? (
        <section aria-label="Advance rent credit" className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {advancesQuery.data.items
            .filter((adv) => adv.balancePaisa > 0)
            .map((adv) => (
              <StatCard
                key={adv.id}
                label="Advance rent"
                value={formatPaisa(adv.balancePaisa)}
                hint={`${adv.tenancyId.slice(-8)} · ${adv.history.filter(h => h.type === 'credit').length} credit${adv.history.filter(h => h.type === 'credit').length === 1 ? '' : 's'}`}
                icon={Wallet}
                tone="brand"
              />
            ))}
        </section>
      ) : null}

      <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 sm:inline-flex dark:border-slate-800 dark:bg-slate-900">
        {filterTabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStatusFilter(tab.key)}
            className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition ${
              statusFilter === tab.key
                ? 'bg-brand-700 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {tab.label}
            <span className={statusFilter === tab.key ? 'text-brand-100' : 'text-slate-400'}>{tab.count}</span>
          </button>
        ))}
      </div>

      {invoicesQuery.isLoading ? <LoadingBlock label="Loading rent invoices..." /> : null}
      {invoicesQuery.isError ? (
        <ErrorBlock
          message={getApiError(invoicesQuery.error).message}
          onRetry={() => void invoicesQuery.refetch()}
        />
      ) : null}

      {!invoicesQuery.isLoading && !invoicesQuery.isError && invoices.length === 0 ? (
        <EmptyBlock
          icon={CalendarDays}
          title={`No invoices for ${formatMonth(month)}`}
          text="Generate this month's invoices from the active tenancies, or add a tenant first."
          action={
            <Button size="sm" onClick={() => generateMutation.mutate()} disabled={generateMutation.isPending}>
              {generateMutation.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <PlusCircle className="size-4" aria-hidden="true" />}
              Generate invoices
            </Button>
          }
        />
      ) : null}

      {!invoicesQuery.isLoading && !invoicesQuery.isError && invoices.length > 0 && filtered.length === 0 ? (
        <EmptyBlock icon={ReceiptText} title={`No ${statusFilter} invoices`} text="Choose another status filter." />
      ) : null}

      {filtered.length > 0 ? (
        <>
          <Card className="hidden overflow-hidden p-0 md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Tenant / unit</th>
                    <th className="px-4 py-3 font-semibold">Due date</th>
                    <th className="px-4 py-3 text-right font-semibold">Expected</th>
                    <th className="px-4 py-3 text-right font-semibold">Collected</th>
                    <th className="px-4 py-3 text-right font-semibold">Balance</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filtered.map((invoice) => (
                    <tr key={invoice.id} className="align-top hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900 dark:text-white">{invoice.tenantName}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {invoice.unitName} ({invoice.unitNumber})
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">{formatDate(invoice.dueDate)}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatPaisa(invoice.expectedPaisa)}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-green-700 dark:text-green-400">
                        {formatPaisa(invoice.paidPaisa)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatPaisa(invoice.balancePaisa)}</td>
                      <td className="px-4 py-3">
                        <Badge tone={statusTone[invoice.status]}>{statusLabel[invoice.status]}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <InvoiceActions invoice={invoice} onAdjust={setAdjusting} onDetails={(item) => setDetailId(item.id)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="space-y-3 md:hidden">
            {filtered.map((invoice) => (
              <Card key={invoice.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900 dark:text-white">{invoice.tenantName}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {invoice.unitName} ({invoice.unitNumber}) · due {formatDate(invoice.dueDate)}
                    </p>
                  </div>
                  <Badge tone={statusTone[invoice.status]}>{statusLabel[invoice.status]}</Badge>
                </div>
                <dl className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-center dark:bg-slate-950/40">
                  <div>
                    <dt className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Expected</dt>
                    <dd className="text-xs font-bold text-slate-900 dark:text-white">{formatPaisa(invoice.expectedPaisa)}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Paid</dt>
                    <dd className="text-xs font-bold text-green-700 dark:text-green-400">{formatPaisa(invoice.paidPaisa)}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Balance</dt>
                    <dd className="text-xs font-bold text-slate-900 dark:text-white">{formatPaisa(invoice.balancePaisa)}</dd>
                  </div>
                </dl>
                <div className="mt-3">
                  <InvoiceActions invoice={invoice} onAdjust={setAdjusting} onDetails={(item) => setDetailId(item.id)} />
                </div>
              </Card>
            ))}
          </div>
        </>
      ) : null}

      <AdjustInvoiceModal invoice={adjusting} onClose={() => setAdjusting(null)} />
      <InvoiceDetailModal invoiceId={detailId} onClose={() => setDetailId(null)} />
    </>
  );
}
