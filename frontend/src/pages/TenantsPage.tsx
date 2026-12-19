import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarClock,
  ChevronRight,
  FileText,
  Loader2,
  Pencil,
  Phone,
  Plus,
  RefreshCcw,
  Search,
  Trash2,
  UserRound,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { Alert } from '../components/ui/Alert';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Select, Textarea } from '../components/ui/Field';
import { Input } from '../components/ui/Input';
import { PageHeader } from '../components/ui/PageHeader';
import { Spinner } from '../components/ui/Spinner';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '../components/ui/States';
import * as rentalApi from '../features/rental/rentalApi';
import { getApiError } from '../lib/api/errors';
import {
  formatDate,
  formatPaisa,
  rupeesToPaisa,
  todayDateInput,
} from '../lib/format';
import type {
  LeaseStatus,
  TenantListItem,
  TenantProfile,
  UnitView,
} from '../types/rental';

const leaseTone: Record<LeaseStatus, 'success' | 'warning' | 'danger' | 'neutral' | 'brand'> = {
  active: 'success',
  expiring_soon: 'warning',
  expired: 'danger',
  ended: 'neutral',
  renewed: 'brand',
};

const leaseLabel: Record<LeaseStatus, string> = {
  active: 'Lease active',
  expiring_soon: 'Lease expiring soon',
  expired: 'Lease expired',
  ended: 'Lease ended',
  renewed: 'Lease renewed',
};

const createSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Tenant name is required').max(120),
    phone: z.string().trim().min(3, 'Phone number is required').max(30),
    cnic: z.string().trim().max(20),
    emergencyContact: z.string().trim().max(120),
    notes: z.string().trim().max(2000),
    unitId: z.string().min(1, 'Choose a vacant unit'),
    monthlyRent: z.number({ message: 'Enter the agreed monthly rent' }).min(1, 'Rent must be greater than zero').max(1_000_000_000),
    dueDay: z.number({ message: 'Enter a due day' }).int().min(1, 'Due day must be 1-28').max(28, 'Due day must be 1-28'),
    securityDeposit: z.number({ message: 'Enter the security deposit (0 if none)' }).min(0).max(1_000_000_000),
    moveInDate: z.string().min(1, 'Move-in date is required'),
    leaseStartDate: z.string(),
    leaseEndDate: z.string(),
  })
  .refine((data) => !data.leaseEndDate || data.leaseEndDate >= data.moveInDate, {
    message: 'Lease end date cannot be before the move-in date',
    path: ['leaseEndDate'],
  })
  .refine((data) => !data.leaseStartDate || !data.leaseEndDate || data.leaseEndDate >= data.leaseStartDate, {
    message: 'Lease end date cannot be before the lease start date',
    path: ['leaseEndDate'],
  });
type CreateValues = z.infer<typeof createSchema>;

const profileSchema = z.object({
  fullName: z.string().trim().min(2, 'Tenant name is required').max(120),
  phone: z.string().trim().min(3, 'Phone number is required').max(30),
  cnic: z.string().trim().max(20),
  emergencyContact: z.string().trim().max(120),
  notes: z.string().trim().max(2000),
});
type ProfileValues = z.infer<typeof profileSchema>;

const renewSchema = z.object({
  leaseEndDate: z.string().min(1, 'New lease end date is required'),
  newMonthlyRent: z.number({ message: 'Enter the monthly rent' }).min(1, 'Rent must be greater than zero').max(1_000_000_000),
  notes: z.string().trim().max(500),
});
type RenewValues = z.infer<typeof renewSchema>;

const endSchema = z.object({
  moveOutDate: z.string().min(1, 'Move-out date is required'),
  reason: z.string().trim().max(300),
});
type EndValues = z.infer<typeof endSchema>;

function TenantCreateForm({
  units,
  onDone,
  onCreated,
}: {
  units: UnitView[];
  onDone: () => void;
  onCreated: (profile: TenantProfile) => void;
}) {
  const queryClient = useQueryClient();
  const vacantUnits = units.filter((unit) => !unit.isArchived && !unit.occupied);
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CreateValues>({
    resolver: zodResolver(createSchema),
    defaultValues: {
      fullName: '',
      phone: '',
      cnic: '',
      emergencyContact: '',
      notes: '',
      unitId: '',
      monthlyRent: 0,
      dueDay: 5,
      securityDeposit: 0,
      moveInDate: todayDateInput(),
      leaseStartDate: '',
      leaseEndDate: '',
    },
  });

  const selectedUnitId = watch('unitId');

  useEffect(() => {
    const unit = units.find(
      (item) => item.id === selectedUnitId && !item.isArchived && !item.occupied,
    );
    if (unit) {
      setValue('dueDay', unit.dueDay);
      if (unit.monthlyRentPaisa > 0) {
        setValue('monthlyRent', unit.monthlyRentPaisa / 100);
      }
    }
  }, [selectedUnitId, units, setValue]);

  const mutation = useMutation({
    mutationFn: (values: CreateValues) =>
      rentalApi.createTenant({
        fullName: values.fullName,
        phone: values.phone,
        cnic: values.cnic,
        emergencyContact: values.emergencyContact,
        notes: values.notes,
        unitId: values.unitId,
        monthlyRentPaisa: rupeesToPaisa(values.monthlyRent),
        dueDay: values.dueDay,
        securityDepositPaisa: rupeesToPaisa(values.securityDeposit),
        moveInDate: values.moveInDate,
        ...(values.leaseStartDate ? { leaseStartDate: values.leaseStartDate } : {}),
        ...(values.leaseEndDate ? { leaseEndDate: values.leaseEndDate } : {}),
      }),
    onSuccess: (profile) => {
      void queryClient.invalidateQueries({ queryKey: ['tenants'] });
      void queryClient.invalidateQueries({ queryKey: ['units'] });
      void queryClient.invalidateQueries({ queryKey: ['tenancies'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      onCreated(profile);
    },
    onError: (error) => setServerError(getApiError(error).message),
  });

  return (
    <Card className="mb-5 border-brand-200 dark:border-brand-900/60">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold text-slate-900 dark:text-white">Add a tenant</h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Creates the tenant and assigns them to a vacant unit with an active tenancy.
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

      {vacantUnits.length === 0 ? (
        <Alert tone="warning">
          There are no vacant units available. Add a unit or end an existing tenancy first.{' '}
          <Link to="/units" className="font-semibold underline underline-offset-2">
            Go to rental units
          </Link>
        </Alert>
      ) : (
        <form
          className="space-y-5"
          onSubmit={handleSubmit((values) => {
            setServerError(null);
            mutation.mutate(values);
          })}
          noValidate
        >
          {serverError ? <Alert tone="error">{serverError}</Alert> : null}

          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Tenant details
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Full name" placeholder="e.g. Ali Raza" error={errors.fullName?.message} {...register('fullName')} />
              <Input label="Phone" type="tel" placeholder="03xx-xxxxxxx" error={errors.phone?.message} {...register('phone')} />
              <Input label="CNIC (optional)" placeholder="35202-xxxxxxx-x" error={errors.cnic?.message} {...register('cnic')} />
              <Input
                label="Emergency contact (optional)"
                placeholder="Name and phone"
                error={errors.emergencyContact?.message}
                {...register('emergencyContact')}
              />
            </div>
            <div className="mt-4">
              <Textarea label="Notes (optional)" rows={2} error={errors.notes?.message} {...register('notes')} />
            </div>
          </div>

          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Unit and rent agreement
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <Select label="Vacant unit" error={errors.unitId?.message} {...register('unitId')}>
                <option value="">Choose a unit…</option>
                {vacantUnits.map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    {unit.name} ({unit.unitNumber})
                  </option>
                ))}
              </Select>
              <Input
                label="Monthly rent (PKR)"
                type="number"
                min={1}
                step="1"
                error={errors.monthlyRent?.message}
                {...register('monthlyRent', { valueAsNumber: true })}
              />
              <Input
                label="Rent due day (1-28)"
                type="number"
                min={1}
                max={28}
                error={errors.dueDay?.message}
                {...register('dueDay', { valueAsNumber: true })}
              />
              <Input
                label="Security deposit (PKR)"
                type="number"
                min={0}
                step="1"
                error={errors.securityDeposit?.message}
                {...register('securityDeposit', { valueAsNumber: true })}
              />
              <Input
                label="Move-in date"
                type="date"
                error={errors.moveInDate?.message}
                {...register('moveInDate')}
              />
              <Input
                label="Lease end date (optional)"
                type="date"
                error={errors.leaseEndDate?.message}
                {...register('leaseEndDate')}
              />
              <Input
                label="Lease start date (defaults to move-in)"
                type="date"
                error={errors.leaseStartDate?.message}
                {...register('leaseStartDate')}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
              Add tenant &amp; assign unit
            </Button>
            <Button variant="secondary" onClick={onDone}>
              Cancel
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}

function TenancyActions({
  tenancy,
  tenantId,
  onDone,
}: {
  tenancy: TenantProfile['tenancyHistory'][number];
  tenantId: string;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<'renew' | 'end' | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const renewForm = useForm<RenewValues>({
    resolver: zodResolver(renewSchema),
    defaultValues: {
      leaseEndDate: '',
      newMonthlyRent: tenancy.monthlyRentPaisa / 100,
      notes: '',
    },
  });
  const endForm = useForm<EndValues>({
    resolver: zodResolver(endSchema),
    defaultValues: { moveOutDate: todayDateInput(), reason: '' },
  });

  function invalidate(): void {
    void queryClient.invalidateQueries({ queryKey: ['tenant', tenantId] });
    void queryClient.invalidateQueries({ queryKey: ['tenants'] });
    void queryClient.invalidateQueries({ queryKey: ['units'] });
    void queryClient.invalidateQueries({ queryKey: ['tenancies'] });
    void queryClient.invalidateQueries({ queryKey: ['invoices'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  }

  const renewMutation = useMutation({
    mutationFn: (values: RenewValues) =>
      rentalApi.renewTenancy(tenancy.id, {
        leaseEndDate: values.leaseEndDate,
        newMonthlyRentPaisa: rupeesToPaisa(values.newMonthlyRent),
        notes: values.notes,
      }),
    onMutate: () => setServerError(null),
    onSuccess: () => {
      invalidate();
      setMode(null);
      onDone();
    },
    onError: (error) => setServerError(getApiError(error).message),
  });

  const endMutation = useMutation({
    mutationFn: (values: EndValues) => rentalApi.endTenancy(tenancy.id, values),
    onMutate: () => setServerError(null),
    onSuccess: () => {
      invalidate();
      setMode(null);
    },
    onError: (error) => setServerError(getApiError(error).message),
  });

  return (
    <div className="mt-4 space-y-3">
      {serverError ? <Alert tone="error">{serverError}</Alert> : null}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            renewForm.reset({
              leaseEndDate: '',
              newMonthlyRent: tenancy.monthlyRentPaisa / 100,
              notes: '',
            });
            setServerError(null);
            setMode(mode === 'renew' ? null : 'renew');
          }}
        >
          <RefreshCcw className="size-4" aria-hidden="true" /> Renew lease
        </Button>
        <Button
          variant="secondary"
          size="sm"
          className="border-red-200 text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:text-red-300 dark:hover:bg-red-950/40"
          onClick={() => {
            endForm.reset({ moveOutDate: todayDateInput(), reason: '' });
            setServerError(null);
            setMode(mode === 'end' ? null : 'end');
          }}
        >
          End tenancy
        </Button>
        <Link
          to={`/payments?new=1&tenancyId=${encodeURIComponent(tenancy.id)}`}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-700 px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-800"
        >
          <Wallet className="size-4" aria-hidden="true" /> Record payment
        </Link>
      </div>

      {mode === 'renew' ? (
        <form
          className="space-y-3 rounded-xl border border-brand-200 bg-brand-50/50 p-3 dark:border-brand-900/60 dark:bg-brand-950/30"
          onSubmit={renewForm.handleSubmit((values) => renewMutation.mutate(values))}
          noValidate
        >
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Renew lease for {tenancy.unitName}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="New lease end date"
              type="date"
              error={renewForm.formState.errors.leaseEndDate?.message}
              {...renewForm.register('leaseEndDate')}
            />
            <Input
              label="New monthly rent (PKR)"
              type="number"
              min={1}
              error={renewForm.formState.errors.newMonthlyRent?.message}
              {...renewForm.register('newMonthlyRent', { valueAsNumber: true })}
            />
          </div>
          <Input
            label="Renewal notes (optional)"
            placeholder="e.g. 10% annual increase agreed"
            error={renewForm.formState.errors.notes?.message}
            {...renewForm.register('notes')}
          />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" disabled={renewMutation.isPending}>
              {renewMutation.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
              Save renewal
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setMode(null)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : null}

      {mode === 'end' ? (
        <form
          className="space-y-3 rounded-xl border border-red-200 bg-red-50/50 p-3 dark:border-red-900/60 dark:bg-red-950/30"
          onSubmit={endForm.handleSubmit((values) => {
            const confirmed = window.confirm(
              `End the tenancy for this unit on ${values.moveOutDate}? The unit becomes vacant and unpaid invoices stay in history.`,
            );
            if (confirmed) {
              endMutation.mutate(values);
            }
          })}
          noValidate
        >
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            End the tenancy for {tenancy.unitName} ({tenancy.unitNumber})
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Move-out date"
              type="date"
              error={endForm.formState.errors.moveOutDate?.message}
              {...endForm.register('moveOutDate')}
            />
            <Input
              label="Reason (optional)"
              placeholder="e.g. Lease completed"
              error={endForm.formState.errors.reason?.message}
              {...endForm.register('reason')}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="submit"
              size="sm"
              className="bg-red-700 hover:bg-red-800 focus-visible:outline-red-700"
              disabled={endMutation.isPending}
            >
              {endMutation.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
              End tenancy
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setMode(null)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}

function TenantProfileDrawer({ tenantId, onClose }: { tenantId: string; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    function onKey(event: KeyboardEvent): void {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const profileQuery = useQuery({
    queryKey: ['tenant', tenantId],
    queryFn: () => rentalApi.getTenantProfile(tenantId),
    enabled: Boolean(tenantId),
  });

  const profile = profileQuery.data;
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { fullName: '', phone: '', cnic: '', emergencyContact: '', notes: '' },
  });

  function invalidateAll(): void {
    void queryClient.invalidateQueries({ queryKey: ['tenant', tenantId] });
    void queryClient.invalidateQueries({ queryKey: ['tenants'] });
    void queryClient.invalidateQueries({ queryKey: ['units'] });
    void queryClient.invalidateQueries({ queryKey: ['tenancies'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  }

  const updateMutation = useMutation({
    mutationFn: (values: ProfileValues) => rentalApi.updateTenant(tenantId, values),
    onMutate: () => setServerError(null),
    onSuccess: () => {
      invalidateAll();
      setEditing(false);
    },
    onError: (error) => setServerError(getApiError(error).message),
  });

  const archiveMutation = useMutation({
    mutationFn: () => rentalApi.archiveTenant(tenantId),
    onMutate: () => setServerError(null),
    onSuccess: () => invalidateAll(),
    onError: (error) => setServerError(getApiError(error).message),
  });

  const deleteMutation = useMutation({
    mutationFn: () => rentalApi.deleteTenant(tenantId),
    onMutate: () => setServerError(null),
    onSuccess: () => {
      invalidateAll();
      onClose();
    },
    onError: (error) => setServerError(getApiError(error).message),
  });

  const tenant = profile?.tenant;
  const current = profile?.currentTenancy ?? null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        aria-label="Close tenant profile"
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Tenant profile"
        className="relative z-10 flex h-full w-full max-w-xl flex-col overflow-y-auto border-l border-slate-200 bg-slate-50 shadow-2xl dark:border-slate-800 dark:bg-slate-950"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-5 dark:border-slate-800 dark:bg-slate-900/95">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Tenant profile</h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex size-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            aria-label="Close"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-4 p-4 sm:p-5">
          {profileQuery.isLoading ? <LoadingBlock label="Loading tenant..." /> : null}
          {profileQuery.isError ? (
            <ErrorBlock
              message={getApiError(profileQuery.error).message}
              onRetry={() => void profileQuery.refetch()}
            />
          ) : null}

          {tenant && profile ? (
            <>
              <Card>
                {!editing ? (
                  <>
                    <div className="flex items-start gap-3">
                      <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-700 text-base font-bold text-white">
                        {tenant.fullName.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg font-bold text-slate-900 dark:text-white">{tenant.fullName}</h3>
                          <Badge tone={tenant.status === 'active' ? 'success' : 'neutral'}>
                            {tenant.status === 'active' ? 'Active' : 'Archived'}
                          </Badge>
                        </div>
                        <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-300">
                          <Phone className="size-3.5" aria-hidden="true" /> {tenant.phone}
                        </p>
                      </div>
                    </div>

                    <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                      <div>
                        <dt className="text-xs text-slate-500 dark:text-slate-400">CNIC</dt>
                        <dd className="font-medium text-slate-900 dark:text-white">{tenant.cnic || '—'}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500 dark:text-slate-400">Emergency contact</dt>
                        <dd className="font-medium text-slate-900 dark:text-white">{tenant.emergencyContact || '—'}</dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="text-xs text-slate-500 dark:text-slate-400">Notes</dt>
                        <dd className="whitespace-pre-line font-medium text-slate-900 dark:text-white">
                          {tenant.notes || '—'}
                        </dd>
                      </div>
                    </dl>

                    {serverError ? <Alert tone="error" className="mt-3">{serverError}</Alert> : null}
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          reset({
                            fullName: tenant.fullName,
                            phone: tenant.phone,
                            cnic: tenant.cnic,
                            emergencyContact: tenant.emergencyContact,
                            notes: tenant.notes,
                          });
                          setServerError(null);
                          setEditing(true);
                        }}
                      >
                        <Pencil className="size-4" aria-hidden="true" /> Edit details
                      </Button>
                      {(tenant.status === 'active' || tenant.status === 'archived') && !current ? (
                        <>
                          <Button
                            variant="secondary"
                            size="sm"
                            className="border-red-200 text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:text-red-300 dark:hover:bg-red-950/40"
                            disabled={archiveMutation.isPending}
                            onClick={() => {
                              if (window.confirm(`Archive ${tenant.fullName}? Their history is kept.`)) {
                                archiveMutation.mutate();
                              }
                            }}
                          >
                            {archiveMutation.isPending ? <Spinner className="size-4" /> : <X className="size-4" aria-hidden="true" />}
                            Archive tenant
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            className="border-red-200 text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:text-red-300 dark:hover:bg-red-950/40"
                            disabled={deleteMutation.isPending}
                            onClick={() => {
                              if (window.confirm(`PERMANENTLY DELETE ${tenant.fullName}? This cannot be undone. Their payments will be removed from dashboard totals.`)) {
                                deleteMutation.mutate();
                              }
                            }}
                          >
                            {deleteMutation.isPending ? <Spinner className="size-4" /> : <Trash2 className="size-4" aria-hidden="true" />}
                            Delete tenant
                          </Button>
                        </>
                      ) : null}
                    </div>
                  </>
                ) : (
                  <form
                    className="space-y-4"
                    onSubmit={handleSubmit((values) => updateMutation.mutate(values))}
                    noValidate
                  >
                    <h3 className="font-semibold text-slate-900 dark:text-white">Edit tenant details</h3>
                    {serverError ? <Alert tone="error">{serverError}</Alert> : null}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Input label="Full name" error={errors.fullName?.message} {...register('fullName')} />
                      <Input label="Phone" type="tel" error={errors.phone?.message} {...register('phone')} />
                      <Input label="CNIC" error={errors.cnic?.message} {...register('cnic')} />
                      <Input label="Emergency contact" error={errors.emergencyContact?.message} {...register('emergencyContact')} />
                    </div>
                    <Textarea label="Notes" rows={2} error={errors.notes?.message} {...register('notes')} />
                    <div className="flex flex-wrap gap-2">
                      <Button type="submit" size="sm" disabled={updateMutation.isPending}>
                        {updateMutation.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
                        Save details
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
                        Cancel
                      </Button>
                    </div>
                  </form>
                )}
              </Card>

              <section aria-label="Current tenancy">
                <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                  <FileText className="size-4 text-brand-700 dark:text-brand-400" aria-hidden="true" />
                  Current tenancy
                </h3>
                {current ? (
                  <Card>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {current.unitName}{' '}
                          <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                            ({current.unitNumber})
                          </span>
                        </p>
                        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                          {formatPaisa(current.monthlyRentPaisa)} / month · due day {current.dueDay}
                        </p>
                      </div>
                      <Badge tone={leaseTone[current.leaseStatus]}>{leaseLabel[current.leaseStatus]}</Badge>
                    </div>
                    <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <dt className="text-xs text-slate-500 dark:text-slate-400">Security deposit</dt>
                        <dd className="font-medium text-slate-900 dark:text-white">
                          {formatPaisa(current.securityDepositPaisa)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500 dark:text-slate-400">Move-in date</dt>
                        <dd className="font-medium text-slate-900 dark:text-white">{formatDate(current.moveInDate)}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500 dark:text-slate-400">Lease start</dt>
                        <dd className="font-medium text-slate-900 dark:text-white">{formatDate(current.leaseStartDate)}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500 dark:text-slate-400">Lease end</dt>
                        <dd className="font-medium text-slate-900 dark:text-white">
                          {current.leaseEndDate ? formatDate(current.leaseEndDate) : 'Open-ended'}
                        </dd>
                      </div>
                    </dl>
                    <TenancyActions tenancy={current} tenantId={tenantId} onDone={() => undefined} />
                  </Card>
                ) : (
                  <Card className="flex items-center gap-3 text-sm text-slate-500 dark:text-slate-400">
                    <CalendarClock className="size-5 shrink-0" aria-hidden="true" />
                    This tenant has no active tenancy. Assign a vacant unit from the Tenancies API or add a new tenant record.
                  </Card>
                )}
              </section>

              <section aria-label="Tenancy history">
                <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                  <CalendarClock className="size-4 text-brand-700 dark:text-brand-400" aria-hidden="true" />
                  Tenancy history ({profile.tenancyHistory.length})
                </h3>
                <div className="space-y-3">
                  {profile.tenancyHistory.map((tenancy) => (
                    <Card key={tenancy.id} className="p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">
                            {tenancy.unitName} ({tenancy.unitNumber})
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {formatDate(tenancy.moveInDate)} –{' '}
                            {tenancy.moveOutDate ? formatDate(tenancy.moveOutDate) : 'present'}
                          </p>
                        </div>
                        <Badge tone={tenancy.status === 'active' ? 'success' : 'neutral'}>
                          {tenancy.status === 'active' ? 'Active' : 'Ended'}
                        </Badge>
                      </div>
                      <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                        Rent {formatPaisa(tenancy.monthlyRentPaisa)} · due day {tenancy.dueDay} · deposit{' '}
                        {formatPaisa(tenancy.securityDepositPaisa)}
                        {tenancy.leaseEndDate ? ` · lease end ${formatDate(tenancy.leaseEndDate)}` : ''}
                      </p>
                      {tenancy.endReason ? (
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Reason: {tenancy.endReason}</p>
                      ) : null}
                      {tenancy.renewalHistory.length > 0 ? (
                        <ul className="mt-3 space-y-1.5 border-l-2 border-brand-200 pl-3 dark:border-brand-900">
                          {tenancy.renewalHistory.map((renewal, index) => (
                            <li key={`${tenancy.id}-renewal-${index}`} className="text-xs text-slate-600 dark:text-slate-300">
                              Renewed {formatDate(renewal.renewedAt)} → lease to {formatDate(renewal.newLeaseEndDate)} · rent{' '}
                              {formatPaisa(renewal.previousRentPaisa)} → {formatPaisa(renewal.newRentPaisa)}
                              {renewal.notes ? ` · ${renewal.notes}` : ''}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </Card>
                  ))}
                </div>
              </section>
            </>
          ) : null}
        </div>
      </aside>
    </div>
  );
}

export function TenantsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedTenantId = searchParams.get('tenantId');
  const [formOpen, setFormOpen] = useState(searchParams.get('new') === '1');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [status, setStatus] = useState<'all' | 'active' | 'archived'>('all');

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const unitsQuery = useQuery({
    queryKey: ['units', { includeArchived: false }],
    queryFn: () => rentalApi.listUnits(),
  });

  const tenantsQuery = useQuery({
    queryKey: ['tenants', { search: debouncedSearch, status }],
    queryFn: () =>
      rentalApi.listTenants({
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        ...(status !== 'all' ? { status } : {}),
      }),
  });

  const tenants = tenantsQuery.data ?? [];
  const allUnitCount = unitsQuery.data?.length ?? 0;

  function openTenant(id: string): void {
    const next = new URLSearchParams(searchParams);
    next.set('tenantId', id);
    setSearchParams(next, { replace: true });
  }

  function closeTenant(): void {
    const next = new URLSearchParams(searchParams);
    next.delete('tenantId');
    setSearchParams(next, { replace: true });
  }

  return (
    <>
      <PageHeader
        title="Tenants"
        description="Tenant records, active leases and complete tenancy history."
        actions={
          <Button size="sm" onClick={() => setFormOpen((open) => !open)}>
            <Plus className="size-4" aria-hidden="true" />
            Add tenant
          </Button>
        }
      />

      {formOpen ? (
        <TenantCreateForm
          units={unitsQuery.data ?? []}
          onDone={() => {
            setFormOpen(false);
            if (searchParams.get('new') === '1') {
              const next = new URLSearchParams(searchParams);
              next.delete('new');
              setSearchParams(next, { replace: true });
            }
          }}
          onCreated={(profile) => {
            setFormOpen(false);
            const next = new URLSearchParams(searchParams);
            next.delete('new');
            next.set('tenantId', profile.tenant.id);
            setSearchParams(next, { replace: true });
          }}
        />
      ) : null}

      <Card className="mb-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative w-full md:max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name, phone or CNIC"
              aria-label="Search tenants"
              className="h-11 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-800 dark:bg-slate-950/40">
            {(['all', 'active', 'archived'] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatus(key)}
                className={`h-9 rounded-lg px-3 text-xs font-semibold capitalize transition ${
                  status === key
                    ? 'bg-brand-700 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {key}
              </button>
            ))}
          </div>
        </div>
        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
          {allUnitCount} units tracked · {tenants.length} tenant{tenants.length === 1 ? '' : 's'} shown. Leaving out a
          unit lets you add a unit first.
        </p>
      </Card>

      {tenantsQuery.isLoading ? <LoadingBlock label="Loading tenants..." /> : null}
      {tenantsQuery.isError ? (
        <ErrorBlock
          message={getApiError(tenantsQuery.error).message}
          onRetry={() => void tenantsQuery.refetch()}
        />
      ) : null}
      {!tenantsQuery.isLoading && !tenantsQuery.isError && tenants.length === 0 ? (
        <EmptyBlock
          icon={Users}
          title={debouncedSearch ? 'No matching tenants' : 'No tenants yet'}
          text={
            debouncedSearch
              ? 'Try a different name, phone number or CNIC.'
              : 'Add your first tenant and assign them to a vacant unit.'
          }
          action={
            !debouncedSearch ? (
              <Button size="sm" onClick={() => setFormOpen(true)}>
                <Plus className="size-4" aria-hidden="true" /> Add tenant
              </Button>
            ) : undefined
          }
        />
      ) : null}

      <section aria-label="Tenant list" className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {tenants.map((tenant: TenantListItem) => (
          <Card key={tenant.id} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <div
                className={`flex size-11 shrink-0 items-center justify-center rounded-2xl text-sm font-bold ${
                  tenant.status === 'active'
                    ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300'
                    : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                {tenant.fullName.charAt(0).toUpperCase() || <UserRound className="size-5" />}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="truncate font-semibold text-slate-900 dark:text-white">{tenant.fullName}</h3>
                  <Badge tone={tenant.status === 'active' ? 'success' : 'neutral'}>
                    {tenant.status === 'active' ? 'Active' : 'Archived'}
                  </Badge>
                </div>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <Phone className="size-3.5" aria-hidden="true" /> {tenant.phone}
                  {tenant.cnic ? ` · CNIC ${tenant.cnic}` : ''}
                </p>
                {tenant.currentTenancy ? (
                  <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
                    <span className="font-semibold">{tenant.unitName}</span> ({tenant.unitNumber}) ·{' '}
                    {formatPaisa(tenant.currentTenancy.monthlyRentPaisa)} / month
                  </p>
                ) : (
                  <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">No active tenancy</p>
                )}
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              className="self-start sm:self-auto"
              onClick={() => openTenant(tenant.id)}
            >
              View profile
              <ChevronRight className="size-4" aria-hidden="true" />
            </Button>
          </Card>
        ))}
      </section>

      {selectedTenantId ? (
        <TenantProfileDrawer tenantId={selectedTenantId} onClose={closeTenant} />
      ) : null}
    </>
  );
}
