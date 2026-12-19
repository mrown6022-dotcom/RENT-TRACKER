import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Banknote,
  ChevronDown,
  Download,
  Loader2,
  Plus,
  ReceiptText,
  Search,
  Split,
  Undo2,
  Wallet,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Alert } from '../components/ui/Alert';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Select, Textarea } from '../components/ui/Field';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/PageHeader';
import { Spinner } from '../components/ui/Spinner';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '../components/ui/States';
import * as rentApi from '../features/rent/rentApi';
import * as rentalApi from '../features/rental/rentalApi';
import { getApiError } from '../lib/api/errors';
import {
  formatDate,
  formatMonth,
  formatPaisa,
  rupeesToPaisa,
  todayDateInput,
} from '../lib/format';
import type { PaymentMethod, PaymentView, TenancyView } from '../types/rental';

const methodLabels: Record<PaymentMethod, string> = {
  cash: 'Cash',
  bank_transfer: 'Bank transfer',
  easypaisa: 'Easypaisa',
  jazzcash: 'JazzCash',
  cheque: 'Cheque',
  other: 'Other',
};

const methodTone: Record<string, 'brand' | 'success' | 'warning' | 'neutral'> = {
  cash: 'success',
  bank_transfer: 'brand',
  easypaisa: 'warning',
  jazzcash: 'warning',
  cheque: 'neutral',
  other: 'neutral',
};

type ActionMode = 'allocate' | 'correct' | 'refund' | 'reverse' | 'deallocate';

interface ActionState {
  mode: ActionMode;
  payment: PaymentView;
  allocationId?: string;
  allocationMonth?: string;
}

function PaymentForm({
  tenancies,
  defaultTenancyId,
  defaultBillingMonth,
  onDone,
  onRecorded,
}: {
  tenancies: TenancyView[];
  defaultTenancyId: string;
  defaultBillingMonth: string;
  onDone: () => void;
  onRecorded: (payment: PaymentView) => void;
}) {
  const queryClient = useQueryClient();
  const [tenancyId, setTenancyId] = useState(defaultTenancyId);
  const [amount, setAmount] = useState('');
  const [paidAt, setPaidAt] = useState(todayDateInput());
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [billingMonth, setBillingMonth] = useState(defaultBillingMonth);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!tenancyId && tenancies.length > 0) {
      setTenancyId(tenancies[0]?.id ?? '');
    }
  }, [tenancyId, tenancies]);

  const mutation = useMutation({
    mutationFn: () =>
      rentApi.createPayment({
        tenancyId,
        amountPaisa: rupeesToPaisa(Number(amount)),
        paidAt,
        method,
        reference,
        notes,
        ...(billingMonth ? { billingMonth } : {}),
      }),
    onMutate: () => setError(null),
    onSuccess: (payment) => {
      void queryClient.invalidateQueries({ queryKey: ['payments'] });
      void queryClient.invalidateQueries({ queryKey: ['invoices'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      onRecorded(payment);
    },
    onError: (mutationError) => setError(getApiError(mutationError).message),
  });

  function submit(): void {
    const value = Number(amount);
    if (!tenancyId) {
      setError('Choose the tenancy this payment belongs to.');
      return;
    }
    if (!Number.isFinite(value) || value <= 0) {
      setError('Enter a payment amount greater than zero.');
      return;
    }
    if (!paidAt) {
      setError('Choose the payment date.');
      return;
    }
    mutation.mutate();
  }

  return (
    <Card className="mb-5 border-brand-200 dark:border-brand-900/60">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold text-slate-900 dark:text-white">Record a payment</h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Allocate to a specific billing month, or leave the month blank to pay the oldest unpaid rent first.
          </p>
        </div>
        <button
          type="button"
          onClick={onDone}
          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400"
        >
          <X className="size-4" aria-hidden="true" /> Close
        </button>
      </div>

      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        noValidate
      >
        {error ? <Alert tone="error">{error}</Alert> : null}
        {tenancies.length === 0 ? (
          <Alert tone="warning">Add a tenant with an active tenancy before recording payments.</Alert>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Tenancy" value={tenancyId} onChange={(event) => setTenancyId(event.target.value)}>
            <option value="">Choose a tenancy…</option>
            {tenancies.map((tenancy) => (
              <option key={tenancy.id} value={tenancy.id}>
                {tenancy.tenantName} · {tenancy.unitName}
                {tenancy.status === 'ended' ? ' (ended)' : ''}
              </option>
            ))}
          </Select>
          <Input
            label="Amount (PKR)"
            type="number"
            min={1}
            step="1"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            placeholder="e.g. 40000"
          />
          <Input label="Payment date" type="date" value={paidAt} onChange={(event) => setPaidAt(event.target.value)} />
          <Select label="Payment method" value={method} onChange={(event) => setMethod(event.target.value as PaymentMethod)}>
            {Object.entries(methodLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
          <Input
            label="Reference (optional)"
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            placeholder="Cheque no, transaction id…"
          />
          <Input
            label="Billing month (optional)"
            type="month"
            value={billingMonth}
            onChange={(event) => setBillingMonth(event.target.value)}
            hint="Leave blank to apply to the oldest unpaid invoices."
          />
        </div>
        <Textarea label="Notes (optional)" rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={mutation.isPending || tenancies.length === 0}>
            {mutation.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Banknote className="size-4" aria-hidden="true" />}
            Record payment
          </Button>
          <Button variant="secondary" onClick={onDone}>
            Cancel
          </Button>
        </div>
      </form>
    </Card>
  );
}

function ActionDialog({ action, onClose }: { action: ActionState | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const payment = action?.payment;

  const [amount, setAmount] = useState('');
  const [paidAt, setPaidAt] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [billingMonth, setBillingMonth] = useState('');
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (!action) return;
    setError(null);
    setReason('');
    setBillingMonth('');
    if (action.mode === 'allocate') {
      setAmount('');
    } else if (action.mode === 'correct') {
      setAmount(String(action.payment.amountPaisa / 100));
      setPaidAt(action.payment.paidAt.slice(0, 10));
      setMethod(action.payment.method);
      setReference(action.payment.reference);
      setNotes(action.payment.notes);
    } else if (action.mode === 'refund') {
      setAmount(String(action.payment.unallocatedPaisa / 100));
    }
  }, [action]);

  function invalidate(): void {
    void queryClient.invalidateQueries({ queryKey: ['payments'] });
    void queryClient.invalidateQueries({ queryKey: ['invoices'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  }

  const allocateMutation = useMutation({
    mutationFn: () =>
      rentApi.allocatePayment(payment?.id ?? '', {
        billingMonth,
        ...(amount ? { amountPaisa: rupeesToPaisa(Number(amount)) } : {}),
      }),
    onMutate: () => setError(null),
    onSuccess: () => {
      invalidate();
      onClose();
    },
    onError: (mutationError) => setError(getApiError(mutationError).message),
  });

  const correctMutation = useMutation({
    mutationFn: () =>
      rentApi.correctPayment(payment?.id ?? '', {
        reason,
        amountPaisa: rupeesToPaisa(Number(amount)),
        paidAt,
        method,
        reference,
        notes,
      }),
    onMutate: () => setError(null),
    onSuccess: () => {
      invalidate();
      onClose();
    },
    onError: (mutationError) => setError(getApiError(mutationError).message),
  });

  const refundMutation = useMutation({
    mutationFn: () =>
      rentApi.refundPayment(payment?.id ?? '', {
        amountPaisa: rupeesToPaisa(Number(amount)),
        reason,
        date: todayDateInput(),
      }),
    onMutate: () => setError(null),
    onSuccess: () => {
      invalidate();
      onClose();
    },
    onError: (mutationError) => setError(getApiError(mutationError).message),
  });

  const reverseMutation = useMutation({
    mutationFn: () => rentApi.reversePayment(payment?.id ?? '', reason),
    onMutate: () => setError(null),
    onSuccess: () => {
      invalidate();
      onClose();
    },
    onError: (mutationError) => setError(getApiError(mutationError).message),
  });

  const deallocateMutation = useMutation({
    mutationFn: () =>
      rentApi.removeAllocation(payment?.id ?? '', action?.allocationId ?? '', reason),
    onMutate: () => setError(null),
    onSuccess: () => {
      invalidate();
      onClose();
    },
    onError: (mutationError) => setError(getApiError(mutationError).message),
  });

  if (!action || !payment) return null;

  const titles: Record<ActionMode, string> = {
    allocate: 'Allocate payment credit',
    correct: 'Correct payment details',
    refund: 'Record a refund',
    reverse: 'Reverse payment',
    deallocate: 'Remove allocation',
  };

  const descriptions: Record<ActionMode, string> = {
    allocate: `Unallocated credit: ${formatPaisa(payment.unallocatedPaisa)}.`,
    correct: 'The original values are preserved in the payment history.',
    refund: `Maximum refundable now: ${formatPaisa(payment.unallocatedPaisa)}.`,
    reverse: 'Reverses every active allocation and removes the payment from collected rent. History is kept.',
    deallocate: action.allocationMonth
      ? `Remove the ${formatMonth(action.allocationMonth)} allocation. The invoice balance is restored.`
      : 'Remove this allocation. The invoice balance is restored.',
  };

  function submit(): void {
    setError(null);
    const numericAmount = Number(amount);
    if (action?.mode === 'allocate') {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(billingMonth)) {
        setError('Choose a billing month in YYYY-MM format.');
        return;
      }
      if (amount && (!Number.isFinite(numericAmount) || numericAmount <= 0)) {
        setError('Enter a valid allocation amount, or leave it blank to allocate all credit.');
        return;
      }
      allocateMutation.mutate();
      return;
    }
    if (action?.mode === 'correct') {
      if (reason.trim().length < 2) {
        setError('A reason is required for corrections.');
        return;
      }
      if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
        setError('Enter a valid payment amount.');
        return;
      }
      if (!paidAt) {
        setError('Choose the payment date.');
        return;
      }
      correctMutation.mutate();
      return;
    }
    if (action?.mode === 'refund') {
      if (reason.trim().length < 2) {
        setError('A reason is required for refunds.');
        return;
      }
      if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
        setError('Enter a refund amount greater than zero.');
        return;
      }
      if (numericAmount > (payment?.unallocatedPaisa ?? 0) / 100) {
        setError('Refund exceeds the unallocated credit on this payment.');
        return;
      }
      refundMutation.mutate();
      return;
    }
    if (reason.trim().length < 2) {
      setError('A reason is required for this action.');
      return;
    }
    if (action?.mode === 'reverse') {
      reverseMutation.mutate();
    } else if (action?.mode === 'deallocate') {
      deallocateMutation.mutate();
    }
  }

  const isPending =
    allocateMutation.isPending ||
    correctMutation.isPending ||
    refundMutation.isPending ||
    reverseMutation.isPending ||
    deallocateMutation.isPending;

  return (
    <Modal
      open={Boolean(action)}
      title={titles[action.mode]}
      description={descriptions[action.mode]}
      onClose={onClose}
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        noValidate
      >
        {error ? <Alert tone="error">{error}</Alert> : null}

        {action.mode === 'allocate' ? (
          <>
            <Input
              label="Billing month"
              type="month"
              value={billingMonth}
              onChange={(event) => setBillingMonth(event.target.value)}
            />
            <Input
              label="Amount (PKR, optional)"
              type="number"
              min={1}
              step="1"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              hint="Leave blank to allocate the full available credit."
            />
          </>
        ) : null}

        {action.mode === 'correct' ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Payment amount (PKR)"
                type="number"
                min={1}
                step="1"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
              />
              <Input label="Payment date" type="date" value={paidAt} onChange={(event) => setPaidAt(event.target.value)} />
              <Select label="Method" value={method} onChange={(event) => setMethod(event.target.value as PaymentMethod)}>
                {Object.entries(methodLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
              <Input label="Reference" value={reference} onChange={(event) => setReference(event.target.value)} />
            </div>
            <Textarea label="Notes" rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} />
            <Input
              label="Reason for correction"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="e.g. Receipt amount was typed incorrectly"
            />
          </>
        ) : null}

        {action.mode === 'refund' ? (
          <>
            <Input
              label="Refund amount (PKR)"
              type="number"
              min={1}
              step="1"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
            <Input
              label="Reason for refund"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="e.g. Tenant overpaid in cash"
            />
          </>
        ) : null}

        {action.mode === 'reverse' || action.mode === 'deallocate' ? (
          <Input
            label="Reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder={
              action.mode === 'reverse' ? 'e.g. Cheque bounced' : 'e.g. Applied to the wrong month'
            }
          />
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Button
            type="submit"
            disabled={isPending}
            className={
              action.mode === 'reverse' || action.mode === 'deallocate'
                ? 'bg-red-700 hover:bg-red-800 focus-visible:outline-red-700'
                : undefined
            }
          >
            {isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
            {action.mode === 'allocate'
              ? 'Allocate'
              : action.mode === 'correct'
                ? 'Save correction'
                : action.mode === 'refund'
                  ? 'Record refund'
                  : action.mode === 'reverse'
                    ? 'Reverse payment'
                    : 'Remove allocation'}
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function PaymentCard({
  payment,
  onAction,
  onDownload,
  downloading,
}: {
  payment: PaymentView;
  onAction: (action: ActionState) => void;
  onDownload: (payment: PaymentView) => void;
  downloading: boolean;
}) {
  const active = payment.status === 'active';
  return (
    <Card>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-mono text-sm font-bold text-slate-900 dark:text-white">{payment.receiptNumber}</p>
            <Badge tone={methodTone[payment.method] ?? 'neutral'}>{methodLabels[payment.method] ?? payment.method}</Badge>
            {payment.status === 'reversed' ? <Badge tone="danger">Reversed</Badge> : null}
          </div>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {payment.tenantName} · {payment.unitName} ({payment.unitNumber})
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Paid {formatDate(payment.paidAt)}
            {payment.reference ? ` · Ref ${payment.reference}` : ''}
          </p>
        </div>
        <div className="text-left sm:text-right">
          <p className="text-xl font-bold tabular-nums text-slate-900 dark:text-white">{formatPaisa(payment.amountPaisa)}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {formatPaisa(payment.allocatedPaisa)} allocated
            {payment.unallocatedPaisa > 0 ? ` · ${formatPaisa(payment.unallocatedPaisa)} credit` : ''}
          </p>
        </div>
      </div>

      {payment.status === 'reversed' ? (
        <Alert tone="warning" className="mt-3">
          Reversed{payment.reversalReason ? `: ${payment.reversalReason}` : ''}. This amount is not counted as collected rent.
        </Alert>
      ) : null}

      {payment.notes ? <p className="mt-3 whitespace-pre-line text-xs text-slate-500 dark:text-slate-400">{payment.notes}</p> : null}

      <details className="group mt-3 rounded-xl border border-slate-200 dark:border-slate-800">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
          <span>
            Allocations ({payment.allocations.length}) · History ({payment.history.length})
            {payment.refunds.length > 0 ? ` · Refunds (${payment.refunds.length})` : ''}
          </span>
          <ChevronDown className="size-4 transition group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="space-y-3 border-t border-slate-200 px-3 py-3 dark:border-slate-800">
          {payment.allocations.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">No invoice allocations yet.</p>
          ) : (
            <ul className="space-y-2">
              {payment.allocations.map((allocation) => (
                <li key={allocation.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-2 text-xs dark:bg-slate-950/40">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {allocation.billingMonth ? formatMonth(allocation.billingMonth) : 'General'}
                    </span>
                    <Badge tone={allocation.status === 'active' ? 'success' : 'neutral'}>{allocation.status}</Badge>
                    {allocation.reason ? <span className="text-slate-500 dark:text-slate-400">{allocation.reason}</span> : null}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold tabular-nums text-slate-900 dark:text-white">{formatPaisa(allocation.amountPaisa)}</span>
                    {active && allocation.status === 'active' ? (
                      <button
                        type="button"
                        onClick={() =>
                          onAction({
                            mode: 'deallocate',
                            payment,
                            allocationId: allocation.id,
                            allocationMonth: allocation.billingMonth,
                          })
                        }
                        className="font-semibold text-red-600 underline underline-offset-2 hover:text-red-700 dark:text-red-400"
                      >
                        Remove
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}

          {payment.refunds.length > 0 ? (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Refunds</p>
              <ul className="mt-1 space-y-1">
                {payment.refunds.map((refund) => (
                  <li key={refund.id} className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <span>
                      {formatDate(refund.date)} · {refund.reason}
                    </span>
                    <span className="font-semibold tabular-nums">{formatPaisa(refund.amountPaisa)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {payment.history.length > 0 ? (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Change history</p>
              <ul className="mt-1 space-y-1">
                {payment.history.map((entry) => (
                  <li key={entry.id} className="text-xs text-slate-600 dark:text-slate-300">
                    <span className="font-semibold capitalize">{entry.action.replaceAll('_', ' ')}</span> · {formatDate(entry.at)} · {entry.reason}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </details>

      <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
        <Button variant="secondary" size="sm" onClick={() => onDownload(payment)} disabled={downloading}>
          {downloading ? <Spinner className="size-4" /> : <Download className="size-4" aria-hidden="true" />}
          Receipt
        </Button>
        {active && payment.unallocatedPaisa > 0 ? (
          <>
            <Button variant="secondary" size="sm" onClick={() => onAction({ mode: 'allocate', payment })}>
              <Split className="size-4" aria-hidden="true" /> Allocate
            </Button>
            <Button variant="secondary" size="sm" onClick={() => onAction({ mode: 'refund', payment })}>
              <Undo2 className="size-4" aria-hidden="true" /> Refund
            </Button>
          </>
        ) : null}
        {active ? (
          <>
            <Button variant="secondary" size="sm" onClick={() => onAction({ mode: 'correct', payment })}>
              <Wallet className="size-4" aria-hidden="true" /> Correct
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="border-red-200 text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:text-red-300 dark:hover:bg-red-950/40"
              onClick={() => onAction({ mode: 'reverse', payment })}
            >
              <Undo2 className="size-4" aria-hidden="true" /> Reverse
            </Button>
          </>
        ) : null}
      </div>
    </Card>
  );
}

export function PaymentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [formOpen, setFormOpen] = useState(searchParams.get('new') === '1');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [method, setMethod] = useState('');
  const [action, setAction] = useState<ActionState | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setFormOpen(true);
    }
  }, [searchParams]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const tenanciesQuery = useQuery({
    queryKey: ['tenancies', 'all'],
    queryFn: () => rentalApi.listTenancies(),
  });

  const paymentsQuery = useQuery({
    queryKey: ['payments', { search: debouncedSearch, method }],
    queryFn: () =>
      rentApi.listPayments({
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        ...(method ? { method } : {}),
      }),
  });

  const payments = paymentsQuery.data ?? [];

  function closeForm(): void {
    setFormOpen(false);
    const next = new URLSearchParams(searchParams);
    next.delete('new');
    next.delete('tenancyId');
    next.delete('billingMonth');
    setSearchParams(next, { replace: true });
  }

  function handleRecorded(payment: PaymentView): void {
    setSuccessMessage(
      `Payment ${payment.receiptNumber} recorded: ${formatPaisa(payment.amountPaisa)} (${formatPaisa(
        payment.allocatedPaisa,
      )} allocated${payment.unallocatedPaisa > 0 ? `, ${formatPaisa(payment.unallocatedPaisa)} credit` : ''}).`,
    );
    closeForm();
  }

  const downloadMutation = useMutation({
    mutationFn: (payment: PaymentView) => rentApi.downloadPaymentReceipt(payment.id, payment.receiptNumber),
    onMutate: (payment) => {
      setActionError(null);
      setDownloadingId(payment.id);
    },
    onSettled: () => setDownloadingId(null),
    onError: (error) => setActionError(getApiError(error).message),
  });

  const defaultBillingMonth = searchParams.get('billingMonth') ?? '';
  const defaultTenancyId = searchParams.get('tenancyId') ?? '';

  return (
    <>
      <PageHeader
        title="Payments"
        description="Record rent payments, allocate them to invoices and manage receipts, refunds and corrections."
        actions={
          <Button
            size="sm"
            onClick={() => {
              setSuccessMessage(null);
              setFormOpen(true);
            }}
          >
            <Plus className="size-4" aria-hidden="true" />
            Record payment
          </Button>
        }
      />

      {successMessage ? (
        <Alert tone="success" className="mb-4">
          <div className="flex items-start justify-between gap-3">
            <span>{successMessage}</span>
            <button
              type="button"
              onClick={() => setSuccessMessage(null)}
              className="shrink-0 text-xs font-semibold underline underline-offset-2"
            >
              Dismiss
            </button>
          </div>
        </Alert>
      ) : null}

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

      {formOpen ? (
        <PaymentForm
          tenancies={tenanciesQuery.data ?? []}
          defaultTenancyId={defaultTenancyId}
          defaultBillingMonth={defaultBillingMonth}
          onDone={closeForm}
          onRecorded={handleRecorded}
        />
      ) : null}

      <Card className="mb-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search receipt, reference, tenant or phone"
              aria-label="Search payments"
              className="h-11 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
          <div className="sm:ml-auto sm:w-52">
            <Select label="Method" value={method} onChange={(event) => setMethod(event.target.value)}>
              <option value="">All methods</option>
              {Object.entries(methodLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </Card>

      {paymentsQuery.isLoading ? <LoadingBlock label="Loading payments..." /> : null}
      {paymentsQuery.isError ? (
        <ErrorBlock
          message={getApiError(paymentsQuery.error).message}
          onRetry={() => void paymentsQuery.refetch()}
        />
      ) : null}
      {!paymentsQuery.isLoading && !paymentsQuery.isError && payments.length === 0 ? (
        <EmptyBlock
          icon={ReceiptText}
          title={debouncedSearch || method ? 'No matching payments' : 'No payments recorded yet'}
          text={
            debouncedSearch || method
              ? 'Try a different search or payment method.'
              : 'Record your first rent payment. Receipts are numbered automatically.'
          }
          action={
            !debouncedSearch && !method ? (
              <Button size="sm" onClick={() => setFormOpen(true)}>
                <Plus className="size-4" aria-hidden="true" /> Record payment
              </Button>
            ) : undefined
          }
        />
      ) : null}

      <section aria-label="Payments" className="space-y-3">
        {payments.map((payment) => (
          <PaymentCard
            key={payment.id}
            payment={payment}
            onAction={setAction}
            onDownload={(item) => downloadMutation.mutate(item)}
            downloading={downloadingId === payment.id}
          />
        ))}
      </section>

      <ActionDialog key={action ? `${action.mode}-${action.payment.id}-${action.allocationId ?? ''}` : 'closed'} action={action} onClose={() => setAction(null)} />
    </>
  );
}
