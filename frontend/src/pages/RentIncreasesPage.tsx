import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Check,
  CalendarDays,
  Clock,
  Loader2,
  Minus,
  Plus,
  Settings2,
  Trash2,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Alert } from '../components/ui/Alert';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/PageHeader';
import { Select } from '../components/ui/Field';
import { Spinner } from '../components/ui/Spinner';
import { StatCard } from '../components/ui/StatCard';
import * as rentalApi from '../features/rental/rentalApi';
import * as dashboardApi from '../features/dashboard/dashboardApi';
import { getApiError } from '../lib/api/errors';
import { formatPaisa, todayDateInput } from '../lib/format';
import type {
  ApplyIncreaseInput,
  IncreaseFrequency,
  IncreaseType,
  ManualAdjustmentInput,
  RentIncreasePolicyView,
  RentIncreaseStatus,
  UpsertPolicyInput,
} from '../types/rental';

const frequencyLabels: Record<IncreaseFrequency, string> = {
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  semi_annual: 'Semi-annual',
  yearly: 'Yearly',
  custom: 'Custom interval',
};

const typeLabels: Record<IncreaseType, string> = {
  percentage: 'Percentage (%)',
  fixed: 'Fixed amount (PKR)',
};

const approvalLabels: Record<'automatic' | 'confirm', string> = {
  automatic: 'Automatic - applies on schedule',
  confirm: 'Requires owner confirmation',
};

const statusTone: Record<RentIncreaseStatus, 'success' | 'warning' | 'danger' | 'neutral' | 'brand'> = {
  disabled: 'neutral',
  ended: 'neutral',
  due: 'danger',
  scheduled: 'brand',
};

const statusLabel: Record<RentIncreaseStatus, string> = {
  disabled: 'Disabled',
  ended: 'Tenancy ended',
  due: 'Due now',
  scheduled: 'Scheduled',
};

const statusIcon: Record<RentIncreaseStatus, LucideIcon> = {
  disabled: Minus,
  ended: AlertCircle,
  due: AlertCircle,
  scheduled: TrendingUp,
};

function formatMonthLabel(month: string): string {
  const [year, mon] = month.split('-').map(Number);
  const date = new Date(year, mon - 1);
  return date.toLocaleString('en-US', { month: 'short', year: 'numeric' });
}

function LoadingBlockWithLabel({ label }: { label: string }) {
  return (
    <Card className="flex flex-col items-center justify-center gap-3 py-12 text-center">
      <Spinner className="size-6" />
      <p className="text-sm text-slate-500 dark:text-slate-400">{label}</p>
    </Card>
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

function EmptyBlockWithAction({
  icon: Icon,
  title,
  text,
  action,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  action?: React.ReactNode;
}) {
  return (
    <Card className="flex flex-col items-center py-10 text-center">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
        <Icon className="size-6" aria-hidden="true" />
      </div>
      <h3 className="mt-3 font-semibold text-slate-900 dark:text-white">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">{text}</p>
      {action && <div className="mt-4">{action}</div>}
    </Card>
  );
}

function PolicyForm({
  policy,
  tenancies,
  onDone,
}: {
  policy: RentIncreasePolicyView | null;
  tenancies: Array<{ id: string; tenantName: string; unitName: string; unitNumber: string }>;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const isEdit = Boolean(policy);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<UpsertPolicyInput>({
    resolver: zodResolver(policySchema),
    defaultValues: {
      tenancyId: '',
      enabled: true,
      increaseType: 'percentage',
      increaseValue: 10,
      frequency: 'yearly',
      customIntervalMonths: null,
      startDate: todayDateInput(),
      approvalMode: 'automatic',
      reminderEnabled: true,
    },
  });

  const mutation = useMutation({
    mutationFn: (values: UpsertPolicyInput) =>
      rentalApi.upsertRentIncreasePolicy(values.tenancyId, values),
    onMutate: () => setServerError(null),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['rent-increases'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      onDone();
    },
    onError: (error) => setServerError(getApiError(error).message),
  });

  if (isEdit && policy) {
    return (
      <Card className="mb-5 border-brand-200 dark:border-brand-900/60">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="font-semibold text-slate-900 dark:text-white">View policy</h2>
          <button
            type="button"
            onClick={onDone}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400"
          >
            Close
          </button>
        </div>
        <div className="space-y-3 text-sm">
          <dl className="grid grid-cols-2 gap-3">
            <dt className="text-slate-500 dark:text-slate-400">Tenant</dt>
            <dd className="font-medium text-slate-900 dark:text-white">{policy.tenantName}</dd>
            <dt className="text-slate-500 dark:text-slate-400">Unit</dt>
            <dd className="font-medium text-slate-900 dark:text-white">{policy.unitName} ({policy.unitNumber})</dd>
            <dt className="text-slate-500 dark:text-slate-400">Status</dt>
            <dd className="font-medium text-slate-900 dark:text-white">
              <Badge tone={statusTone[policy.status]}>{statusLabel[policy.status]}</Badge>
            </dd>
            <dt className="text-slate-500 dark:text-slate-400">Type</dt>
            <dd className="font-medium text-slate-900 dark:text-white">
              {typeLabels[policy.increaseType]} {policy.increaseType === 'percentage' ? `${policy.increaseValue}%` : formatPaisa(policy.increaseValue * 100)}
            </dd>
            <dt className="text-slate-500 dark:text-slate-400">Frequency</dt>
            <dd className="font-medium text-slate-900 dark:text-white">{frequencyLabels[policy.frequency]}</dd>
            <dt className="text-slate-500 dark:text:sage-400">Next increase</dt>
            <dd className="font-medium text-slate-900 dark:text-white">{policy.nextEffectiveDate ? formatMonthLabel(policy.nextEffectiveDate) : '—'}</dd>
            <dt className="text-slate-500 dark:text-slate-400">Applied count</dt>
            <dd className="font-medium text-slate-900 dark:text-white">{policy.appliedCount}</dd>
            <dt className="text-slate-500 dark:text-slate-400">Approval</dt>
            <dd className="font-medium text-slate-900 dark:text-white">{approvalLabels[policy.approvalMode]}</dd>
            <dt className="text-slate-500 dark:text-slate-400">Reminders</dt>
            <dd className="font-medium text-slate-900 dark:text-white">{policy.reminderEnabled ? 'Enabled' : 'Disabled'}</dd>
          </dl>
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
            <p className="font-semibold text-slate-900 dark:text-white">Schedule preview (next 4 occurrences)</p>
            <ul className="mt-2 space-y-1.5">
              {policy.preview.schedule.map((entry, index) => (
                <li key={index} className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                  <span>{formatMonthLabel(entry.effectiveDate)}</span>
                  <span className="font-semibold tabular-nums">{formatPaisa(entry.newRentPaisa)}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="secondary" onClick={onDone}>Close</Button>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card className="mb-5 border-brand-200 dark:border-brand-900/60">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="font-semibold text-slate-900 dark:text-white">Create rent increase policy</h2>
        <button
          type="button"
          onClick={onDone}
          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400"
        >
          Close
        </button>
      </div>
        <form className="space-y-5" onSubmit={handleSubmit((values) => mutation.mutate(values as unknown as UpsertPolicyInput))} noValidate>
        {serverError ? <Alert tone="error">{serverError}</Alert> : null}
        <div>
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Tenancy</h3>
          <Select label="Active tenancy" error={errors.tenancyId?.message} {...register('tenancyId')}>
            <option value="">Choose a tenancy…</option>
            {tenancies.map((tenancy) => (
              <option key={tenancy.id} value={tenancy.id}>
                {tenancy.tenantName} · {tenancy.unitName} ({tenancy.unitNumber})
              </option>
            ))}
          </Select>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Increase type" error={errors.increaseType?.message} {...register('increaseType')}>
            <option value="percentage">Percentage (%)</option>
            <option value="fixed">Fixed amount (PKR)</option>
          </Select>
          <Input
            label={watch('increaseType') === 'percentage' ? 'Percentage increase (%)' : 'Fixed increase (PKR)'}
            type="number"
            step={watch('increaseType') === 'percentage' ? '0.01' : '1'}
            min={watch('increaseType') === 'percentage' ? '0.01' : '1'}
            error={errors.increaseValue?.message}
            {...register('increaseValue', { valueAsNumber: true })}
          />
          <Select label="Frequency" error={errors.frequency?.message} {...register('frequency')}>
            <option value="monthly">Monthly</option>
            <option value="quarterly">Quarterly</option>
            <option value="semi_annual">Semi-annual</option>
            <option value="yearly">Yearly</option>
            <option value="custom">Custom interval</option>
          </Select>
          {watch('frequency') === 'custom' && (
            <Input
              label="Custom interval (months)"
              type="number"
              min="1"
              max="120"
              error={errors.customIntervalMonths?.message}
              {...register('customIntervalMonths', { valueAsNumber: true })}
            />
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Start date"
            type="date"
            error={errors.startDate?.message}
            {...register('startDate')}
          />
          <Select label="Approval mode" error={errors.approvalMode?.message} {...register('approvalMode')}>
            <option value="automatic">Automatic</option>
            <option value="confirm">Requires confirmation</option>
          </Select>
        </div>
        <div className="flex items-center gap-2">
          <input type="checkbox" id="enabled" {...register('enabled')} className="size-4 rounded border-slate-300 accent-brand-700 dark:border-slate-600" />
          <label htmlFor="enabled" className="text-sm font-medium text-slate-700 dark:text-slate-200">Enabled</label>
        </div>
        <div className="flex items-center gap-2">
          <input type="checkbox" id="reminderEnabled" {...register('reminderEnabled')} className="size-4 rounded border-slate-300 accent-brand-700 dark:border-slate-600" />
          <label htmlFor="reminderEnabled" className="text-sm font-medium text-slate-700 dark:text-slate-200">Send reminder 7 days before increase</label>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
            Create policy
          </Button>
          <Button variant="secondary" onClick={onDone}>
            Cancel
          </Button>
        </div>
      </form>
    </Card>
  );
}

const policySchema = z
  .object({
    tenancyId: z.string().min(1, 'Choose an active tenancy'),
    enabled: z.boolean().default(true),
    increaseType: z.enum(['percentage', 'fixed']),
    increaseValue: z.number({ message: 'Enter the increase amount' }).positive('Increase must be greater than zero'),
    frequency: z.enum(['monthly', 'quarterly', 'semi_annual', 'yearly', 'custom']),
    customIntervalMonths: z.number().int().min(1).max(120).nullable().optional(),
    startDate: z.string().min(1, 'Start date is required'),
    approvalMode: z.enum(['automatic', 'confirm']).default('automatic'),
    reminderEnabled: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    if (data.frequency === 'custom' && !data.customIntervalMonths) {
      ctx.addIssue({
        code: 'custom',
        path: ['customIntervalMonths'],
        message: 'Custom frequency requires interval months',
      });
    }
    if (data.increaseType === 'percentage' && data.increaseValue > 1000) {
      ctx.addIssue({
        code: 'custom',
        path: ['increaseValue'],
        message: 'Percentage cannot exceed 1000%',
      });
    }
  });

function ApplyIncreaseModal({
  policy,
  onClose,
}: {
  policy: RentIncreasePolicyView | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);
  const [overrideRent, setOverrideRent] = useState('');

  const mutation = useMutation({
    mutationFn: (values: ApplyIncreaseInput) => rentalApi.applyRentIncrease(policy?.tenancyId ?? '', values),
    onMutate: () => setServerError(null),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['rent-increases'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      onClose();
    },
    onError: (error) => setServerError(getApiError(error).message),
  });

  if (!policy) return null;

  const preview = policy.preview;
  const currentRent = formatPaisa(policy.currentRentPaisa);
  const newRent = formatPaisa(preview.newRentPaisa);
  const increaseAmount = formatPaisa(preview.increasePaisa);
  const increasePercent = preview.increasePercent.toFixed(1);

  return (
    <Modal
      open={Boolean(policy)}
      title={`Apply increase for ${policy.tenantName}`}
      description={`${policy.unitName} · ${preview.frequency} · effective ${formatMonthLabel(preview.effectiveDate)}`}
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-950/40">
          <p>Current rent: <span className="font-semibold">{currentRent}</span></p>
          <p>New rent: <span className="font-semibold text-green-700 dark:text-green-400">{newRent}</span></p>
          <p>Increase: <span className="font-semibold text-brand-700 dark:text-brand-300">+{increaseAmount} ({increasePercent}%)</span></p>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
            Override new rent (PKR, optional)
          </label>
          <Input
            label="Override new rent (PKR, optional)"
            type="number"
            min="1"
            step="1"
            value={overrideRent}
            onChange={(e) => setOverrideRent(e.target.value)}
            placeholder="Leave blank to use calculated amount"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Note (optional)</label>
          <input
            type="text"
            maxLength={300}
            className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 shadow-sm outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            placeholder="e.g. Annual renewal agreed"
          />
        </div>
        {serverError ? <Alert tone="error">{serverError}</Alert> : null}
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={() => mutation.mutate({ newRentPaisa: overrideRent ? Math.round(Number(overrideRent) * 100) : undefined })} disabled={mutation.isPending}>
            {mutation.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : 'Apply increase'}
          </Button>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
        </div>
      </div>
    </Modal>
  );
}

function ManualAdjustmentModal({
  policy,
  onClose,
}: {
  policy: RentIncreasePolicyView | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);
  const [newRent, setNewRent] = useState('');
  const [effectiveDate, setEffectiveDate] = useState(todayDateInput());
  const [reason, setReason] = useState('');

  const mutation = useMutation({
    mutationFn: (values: ManualAdjustmentInput) => rentalApi.manualRentAdjustment(policy?.tenancyId ?? '', values),
    onMutate: () => setServerError(null),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['rent-increases'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      onClose();
    },
    onError: (error) => setServerError(getApiError(error).message),
  });

  if (!policy) return null;

  return (
    <Modal
      open={Boolean(policy)}
      title={`Manual rent adjustment for ${policy.tenantName}`}
      description={`${policy.unitName} · current rent ${formatPaisa(policy.currentRentPaisa)}`}
      onClose={onClose}
    >
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); mutation.mutate({ newRentPaisa: Math.round(Number(newRent) * 100), effectiveDate, reason }); }} noValidate>
        {serverError ? <Alert tone="error">{serverError}</Alert> : null}
        <Input
          label="New monthly rent (PKR)"
          type="number"
          min="1"
          step="1"
          value={newRent}
          onChange={(e) => setNewRent(e.target.value)}
          placeholder={formatPaisa(policy.currentRentPaisa)}
          required
        />
        <Input label="Effective date" type="date" value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} required />
        <Input label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Market rate adjustment" required />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : 'Save adjustment'}
          </Button>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Modal>
  );
}

function PolicyCard({
  policy,
  onView,
  onEdit,
  onApply,
  onAdjust,
  onDelete,
}: {
  policy: RentIncreasePolicyView;
  onView: () => void;
  onEdit: () => void;
  onApply: () => void;
  onAdjust: () => void;
  onDelete: (id: string) => void;
}) {
  const preview = policy.preview;
  const Icon = statusIcon[policy.status];
  const nextDate = policy.nextEffectiveDate ? formatMonthLabel(policy.nextEffectiveDate) : '—';

  return (
    <Card key={policy.id} className={`flex flex-col gap-4 ${policy.status === 'disabled' ? 'opacity-75' : ''}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate font-semibold text-slate-900 dark:text-white">{policy.tenantName}</h3>
            <Badge tone="neutral">{policy.unitNumber}</Badge>
            <Badge tone={statusTone[policy.status]}>{statusLabel[policy.status]}</Badge>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{policy.unitName}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Icon className={`size-5 ${policy.status === 'due' ? 'text-red-500' : policy.status === 'scheduled' ? 'text-brand-600' : 'text-slate-400'}`} aria-hidden="true" />
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-3 text-sm">
        <dt className="text-slate-500 dark:text-slate-400">Type</dt>
        <dd className="font-medium text-slate-900 dark:text-white">
          {typeLabels[policy.increaseType]} {policy.increaseType === 'percentage' ? `${policy.increaseValue}%` : formatPaisa(Math.round(policy.increaseValue * 100))}
        </dd>
        <dt className="text-slate-500 dark:text-slate-400">Frequency</dt>
        <dd className="font-medium text-slate-900 dark:text-white">{frequencyLabels[policy.frequency]}</dd>
        <dt className="text-slate-500 dark:text-slate-400">Next increase</dt>
        <dd className="font-medium text-slate-900 dark:text-white">{nextDate}</dd>
        <dt className="text-slate-500 dark:text-slate-400">Applied</dt>
        <dd className="font-medium text-slate-900 dark:text-white">{policy.appliedCount} time{policy.appliedCount === 1 ? '' : 's'}</dd>
        <dt className="text-slate-500 dark:text-slate-400">Current rent</dt>
        <dd className="font-medium text-slate-900 dark:text-white">{formatPaisa(policy.currentRentPaisa)}</dd>
        <dt className="text-slate-500 dark:text-slate-400">Next rent</dt>
        <dd className="font-medium text-green-700 dark:text-green-400">{formatPaisa(preview.newRentPaisa)}</dd>
        <dt className="text-slate-500 dark:text-slate-400">Approval</dt>
        <dd className="font-medium text-slate-900 dark:text-white">{approvalLabels[policy.approvalMode]}</dd>
      </dl>

      <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
        <p className="font-semibold text-slate-900 dark:text-white">Schedule preview</p>
        <ul className="mt-2 space-y-1.5 max-h-32 overflow-y-auto">
          {preview.schedule.map((entry, index) => (
            <li key={index} className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
              <span>{formatMonthLabel(entry.effectiveDate)}</span>
              <span className="font-semibold tabular-nums">{formatPaisa(entry.newRentPaisa)}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
        <Button variant="secondary" size="sm" onClick={onView}>
          View
        </Button>
        <Button variant="secondary" size="sm" onClick={onEdit}>
          Edit
        </Button>
        {policy.status === 'due' && policy.approvalMode === 'confirm' ? (
          <Button size="sm" onClick={onApply}>
            <Check className="size-4" aria-hidden="true" /> Apply
          </Button>
        ) : policy.status === 'due' && policy.approvalMode === 'automatic' ? (
          <Badge tone="success">Auto-applies</Badge>
        ) : null}
        <Button variant="secondary" size="sm" onClick={onAdjust}>
          <Settings2 className="size-4" aria-hidden="true" /> Adjust
        </Button>
        <Button variant="secondary" size="sm" className="border-red-200 text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:text-red-300 dark:hover:bg-red-950/40" onClick={() => onDelete(policy.id)}>
          <Trash2 className="size-4" aria-hidden="true" /> Delete
        </Button>
      </div>
    </Card>
  );
}

export function RentIncreasesPage() {
  const queryClient = useQueryClient();
  const [selectedPolicy, setSelectedPolicy] = useState<RentIncreasePolicyView | null>(null);
  const [editingPolicy, setEditingPolicy] = useState<RentIncreasePolicyView | null>(null);
  const [applyingPolicy, setApplyingPolicy] = useState<RentIncreasePolicyView | null>(null);
  const [adjustingPolicy, setAdjustingPolicy] = useState<RentIncreasePolicyView | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const policiesQuery = useQuery({
    queryKey: ['rent-increases'],
    queryFn: rentalApi.listRentIncreasePolicies,
  });

  const tenanciesQuery = useQuery({
    queryKey: ['tenancies', 'active'],
    queryFn: () => rentalApi.listTenancies({ status: 'active' }),
  });

  const upcomingQuery = useQuery({
    queryKey: ['dashboard', 'upcoming-increases'],
    queryFn: () => dashboardApi.getUpcomingIncreases(10),
  });

  function refresh(): void {
    void queryClient.invalidateQueries({ queryKey: ['rent-increases'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  }

  const deleteMutation = useMutation({
    mutationFn: (id: string) => rentalApi.deleteRentIncreasePolicy(id),
    onMutate: () => setActionError(null),
    onSuccess: refresh,
    onError: (error) => setActionError(getApiError(error).message),
  });

  const policies = policiesQuery.data ?? [];
  const tenancies = tenanciesQuery.data ?? [];
  const upcoming = upcomingQuery.data ?? [];

  const activePolicies = policies.filter((p) => p.status !== 'disabled' && p.status !== 'ended');
  const dueCount = policies.filter((p) => p.status === 'due').length;
  const scheduledCount = policies.filter((p) => p.status === 'scheduled').length;

  return (
    <>
      <PageHeader
        title="Rent increases"
        description="Configure automatic rent increase policies for active tenancies. Policies can apply automatically or require your confirmation."
        actions={
          <Button size="sm" onClick={() => { setEditingPolicy(null); setSelectedPolicy(null); }}>
            <Plus className="size-4" aria-hidden="true" /> Add policy
          </Button>
        }
      />

      <section aria-label="Rent increase summary" className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Active policies"
          value={String(activePolicies.length)}
          hint="Currently enabled policies"
          icon={TrendingUp}
          tone="brand"
        />
        <StatCard
          label="Due now"
          value={String(dueCount)}
          hint={dueCount > 0 ? 'Require action' : 'All up to date'}
          icon={AlertCircle}
          tone={dueCount > 0 ? 'danger' : 'success'}
        />
        <StatCard
          label="Scheduled"
          value={String(scheduledCount)}
          hint="Future increases scheduled"
          icon={CalendarDays}
          tone="brand"
        />
        <StatCard
          label="Upcoming (30 days)"
          value={String(upcoming.length)}
          hint="Increases due in next 30 days"
          icon={Clock}
          tone="warning"
        />
      </section>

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

      {editingPolicy || !selectedPolicy ? (
        <PolicyForm
          key={editingPolicy?.id ?? 'new-policy'}
          policy={editingPolicy}
          tenancies={tenancies.filter((t) => !policies.some((p) => p.tenancyId === t.id) || editingPolicy?.tenancyId === t.id)}
          onDone={() => { setEditingPolicy(null); setSelectedPolicy(null); }}
        />
      ) : null}

      {selectedPolicy ? (
        <PolicyCard
          key={selectedPolicy.id}
          policy={selectedPolicy}
          onView={() => setSelectedPolicy(selectedPolicy!)}
          onEdit={() => setEditingPolicy(selectedPolicy)}
          onApply={() => setApplyingPolicy(selectedPolicy)}
          onAdjust={() => setAdjustingPolicy(selectedPolicy)}
          onDelete={(id) => {
            if (window.confirm(`Delete the rent increase policy for ${selectedPolicy.tenantName}?`)) {
              deleteMutation.mutate(id);
            }
          }}
        />
      ) : null}

      <section aria-label="Policies" className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {policiesQuery.isLoading ? <LoadingBlockWithLabel label="Loading policies..." /> : null}
        {policiesQuery.isError ? (
          <ErrorBlockWithRetry message={getApiError(policiesQuery.error).message} onRetry={() => void policiesQuery.refetch()} />
        ) : policies.length === 0 ? (
          <EmptyBlockWithAction
            icon={TrendingUp}
            title="No rent increase policies"
            text="Create a policy for an active tenancy to automate rent increases."
            action={
              <Button size="sm" onClick={() => { setEditingPolicy(null); setSelectedPolicy(null); }}>
                <Plus className="size-4" aria-hidden="true" /> Add policy
              </Button>
            }
          />
        ) : (
          policies.map((policy) => (
            <PolicyCard
              key={policy.id}
              policy={policy}
              onView={() => setSelectedPolicy(policy)}
              onEdit={() => { setEditingPolicy(policy); setSelectedPolicy(null); }}
              onApply={() => setApplyingPolicy(policy)}
              onAdjust={() => setAdjustingPolicy(policy)}
              onDelete={() => {
                if (window.confirm(`Delete the rent increase policy for ${policy.tenantName}?`)) {
                  deleteMutation.mutate(policy.id);
                }
              }}
            />
          ))
        )}
      </section>

      <ApplyIncreaseModal policy={applyingPolicy} onClose={() => setApplyingPolicy(null)} />
      <ManualAdjustmentModal policy={adjustingPolicy} onClose={() => setAdjustingPolicy(null)} />
    </>
  );
}