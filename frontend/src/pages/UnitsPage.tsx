import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  DoorOpen,
  Home,
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  UserRound,
  Wallet,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { Alert } from '../components/ui/Alert';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Select, Textarea } from '../components/ui/Field';
import { PageHeader } from '../components/ui/PageHeader';
import { Spinner } from '../components/ui/Spinner';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '../components/ui/States';
import * as rentalApi from '../features/rental/rentalApi';
import { getApiError } from '../lib/api/errors';
import { formatPaisa, rupeesToPaisa } from '../lib/format';
import type { UnitFloor, UnitView } from '../types/rental';

const floorLabels: Record<UnitFloor, string> = {
  ground: 'Ground floor',
  first: 'First floor',
  other: 'Other',
};

const propertySchema = z.object({
  name: z.string().trim().min(2, 'Property name is required').max(120),
  address: z.string().trim().max(300),
});
type PropertyValues = z.infer<typeof propertySchema>;

const unitSchema = z.object({
  name: z.string().trim().min(2, 'Unit name is required').max(80),
  unitNumber: z.string().trim().min(1, 'Unit number is required').max(40),
  floor: z.enum(['ground', 'first', 'other']),
  monthlyRent: z.number({ message: 'Enter the monthly rent' }).min(0, 'Rent cannot be negative').max(1_000_000_000),
  dueDay: z.number({ message: 'Enter a due day' }).int().min(1, 'Due day must be 1-28').max(28, 'Due day must be 1-28'),
  notes: z.string().trim().max(1000),
});
type UnitValues = z.infer<typeof unitSchema>;

function PropertyCard() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const propertyQuery = useQuery({ queryKey: ['property'], queryFn: rentalApi.getProperty });
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PropertyValues>({
    resolver: zodResolver(propertySchema),
    defaultValues: { name: '', address: '' },
  });

  const mutation = useMutation({
    mutationFn: rentalApi.updateProperty,
    onSuccess: (property) => {
      queryClient.setQueryData(['property'], property);
      setEditing(false);
    },
  });

  function startEditing(): void {
    reset({
      name: propertyQuery.data?.name ?? 'My House',
      address: propertyQuery.data?.address ?? '',
    });
    mutation.reset();
    setEditing(true);
  }

  const property = propertyQuery.data;

  return (
    <Card className="mb-5">
      {propertyQuery.isLoading ? (
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Spinner className="size-4" /> Loading property...
        </div>
      ) : null}
      {propertyQuery.isError ? (
        <ErrorBlock
          message={getApiError(propertyQuery.error).message}
          onRetry={() => void propertyQuery.refetch()}
        />
      ) : null}
      {property && !editing ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
              <Home className="size-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Property
              </p>
              <h2 className="truncate text-lg font-bold text-slate-900 dark:text-white">{property.name}</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {property.address || 'No address added yet'}
              </p>
            </div>
          </div>
          <Button variant="secondary" size="sm" className="self-start sm:self-auto" onClick={startEditing}>
            <Pencil className="size-4" aria-hidden="true" />
            Edit property
          </Button>
        </div>
      ) : null}
      {editing ? (
        <form
          className="space-y-4"
          onSubmit={handleSubmit((values) => mutation.mutate(values))}
          noValidate
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold text-slate-900 dark:text-white">Property details</h2>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400"
            >
              <X className="size-4" aria-hidden="true" /> Cancel
            </button>
          </div>
          {mutation.isError ? <Alert tone="error">{getApiError(mutation.error).message}</Alert> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Property name" error={errors.name?.message} {...register('name')} />
            <Input label="Address (optional)" error={errors.address?.message} {...register('address')} />
          </div>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
            Save property
          </Button>
        </form>
      ) : null}
    </Card>
  );
}

function UnitForm({
  unit,
  onDone,
}: {
  unit: UnitView | null;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const isEdit = Boolean(unit);
  const occupied = Boolean(unit?.occupied);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<UnitValues>({
    resolver: zodResolver(unitSchema),
    defaultValues: {
      name: unit?.name ?? '',
      unitNumber: unit?.unitNumber ?? '',
      floor: unit?.floor ?? 'other',
      monthlyRent: unit ? unit.monthlyRentPaisa / 100 : 0,
      dueDay: unit?.dueDay ?? 5,
      notes: unit?.notes ?? '',
    },
  });

  const mutation = useMutation({
    mutationFn: (values: UnitValues) => {
      const payload = {
        name: values.name,
        unitNumber: values.unitNumber,
        floor: values.floor,
        notes: values.notes,
        ...(occupied
          ? {}
          : { monthlyRentPaisa: rupeesToPaisa(values.monthlyRent), dueDay: values.dueDay }),
      };
      return unit ? rentalApi.updateUnit(unit.id, payload) : rentalApi.createUnit({ ...payload, monthlyRentPaisa: rupeesToPaisa(values.monthlyRent), dueDay: values.dueDay });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['units'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      onDone();
    },
  });

  return (
    <Card className="mb-5 border-brand-200 dark:border-brand-900/60">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="font-semibold text-slate-900 dark:text-white">
          {isEdit ? `Edit ${unit?.name}` : 'Add a rental unit'}
        </h2>
        <button
          type="button"
          onClick={onDone}
          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400"
        >
          <X className="size-4" aria-hidden="true" /> Close
        </button>
      </div>
      <form className="space-y-4" onSubmit={handleSubmit((values) => mutation.mutate(values))} noValidate>
        {mutation.isError ? <Alert tone="error">{getApiError(mutation.error).message}</Alert> : null}
        {occupied ? (
          <Alert tone="info">
            This unit is occupied. Rent and due day are managed through its active tenancy.
          </Alert>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Unit name" placeholder="e.g. Ground floor" error={errors.name?.message} {...register('name')} />
          <Input
            label="Unit number"
            placeholder="e.g. GF-01"
            error={errors.unitNumber?.message}
            {...register('unitNumber')}
          />
          <Select label="Floor" error={errors.floor?.message} {...register('floor')}>
            <option value="ground">Ground floor</option>
            <option value="first">First floor</option>
            <option value="other">Other</option>
          </Select>
          <Input
            label="Due day of month"
            type="number"
            min={1}
            max={28}
            disabled={occupied}
            error={errors.dueDay?.message}
            {...register('dueDay', { valueAsNumber: true })}
          />
          <Input
            label="Monthly rent (PKR)"
            type="number"
            min={0}
            step="1"
            disabled={occupied}
            error={errors.monthlyRent?.message}
            {...register('monthlyRent', { valueAsNumber: true })}
          />
        </div>
        <Textarea label="Notes (optional)" rows={2} error={errors.notes?.message} {...register('notes')} />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
            {isEdit ? 'Save changes' : 'Add unit'}
          </Button>
          <Button variant="secondary" onClick={onDone}>
            Cancel
          </Button>
        </div>
      </form>
    </Card>
  );
}

export function UnitsPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [showArchived, setShowArchived] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'occupied' | 'vacant'>('all');
  const [formOpen, setFormOpen] = useState(searchParams.get('new') === '1');
  const [editingUnit, setEditingUnit] = useState<UnitView | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const unitsQuery = useQuery({
    queryKey: ['units', { includeArchived: showArchived }],
    queryFn: () => rentalApi.listUnits({ includeArchived: showArchived }),
  });

  function refresh(): void {
    void queryClient.invalidateQueries({ queryKey: ['units'] });
    void queryClient.invalidateQueries({ queryKey: ['tenants'] });
    void queryClient.invalidateQueries({ queryKey: ['tenancies'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  }

  const archiveMutation = useMutation({
    mutationFn: rentalApi.archiveUnit,
    onMutate: () => setActionError(null),
    onSuccess: refresh,
    onError: (error) => setActionError(getApiError(error).message),
  });

  const restoreMutation = useMutation({
    mutationFn: rentalApi.restoreUnit,
    onMutate: () => setActionError(null),
    onSuccess: refresh,
    onError: (error) => setActionError(getApiError(error).message),
  });

  const allUnits = unitsQuery.data ?? [];
  const activeUnits = allUnits.filter((unit) => !unit.isArchived);
  const occupiedCount = activeUnits.filter((unit) => unit.occupied).length;
  const vacantCount = activeUnits.filter((unit) => !unit.occupied).length;
  const potentialRent = activeUnits.reduce((sum, unit) => sum + unit.monthlyRentPaisa, 0);

  const visibleUnits = allUnits.filter((unit) => {
    if (unit.isArchived) {
      return statusFilter === 'all';
    }
    if (statusFilter === 'occupied') return unit.occupied;
    if (statusFilter === 'vacant') return !unit.occupied;
    return true;
  });

  function openCreate(): void {
    setEditingUnit(null);
    setFormOpen(true);
    setActionError(null);
  }

  function openEdit(unit: UnitView): void {
    setEditingUnit(unit);
    setFormOpen(true);
    setActionError(null);
  }

  function closeForm(): void {
    setFormOpen(false);
    setEditingUnit(null);
    if (searchParams.get('new') === '1') {
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
  }

  function handleArchive(unit: UnitView): void {
    if (window.confirm(`Archive "${unit.name}"? It will no longer be available for new tenancies.`)) {
      archiveMutation.mutate(unit.id);
    }
  }

  const filterTabs: Array<{ key: 'all' | 'occupied' | 'vacant'; label: string; count: number }> = [
    { key: 'all', label: 'All', count: activeUnits.length },
    { key: 'occupied', label: 'Occupied', count: occupiedCount },
    { key: 'vacant', label: 'Vacant', count: vacantCount },
  ];

  return (
    <>
      <PageHeader
        title="Rental units"
        description="Manage the property, its floors/rooms and which units are occupied."
        actions={
          <Button size="sm" onClick={openCreate}>
            <Plus className="size-4" aria-hidden="true" />
            Add unit
          </Button>
        }
      />

      <PropertyCard />

      <section aria-label="Unit summary" className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="flex items-center gap-3 p-4">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
            <Building2 className="size-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Active units</p>
            <p className="text-xl font-bold text-slate-900 dark:text-white">{activeUnits.length}</p>
          </div>
        </Card>
        <Card className="flex items-center gap-3 p-4">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-green-50 text-green-700 dark:bg-green-900/40 dark:text-green-300">
            <KeyRound className="size-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Occupied</p>
            <p className="text-xl font-bold text-slate-900 dark:text-white">{occupiedCount}</p>
          </div>
        </Card>
        <Card className="flex items-center gap-3 p-4">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
            <DoorOpen className="size-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Vacant</p>
            <p className="text-xl font-bold text-slate-900 dark:text-white">{vacantCount}</p>
          </div>
        </Card>
        <Card className="col-span-2 flex items-center gap-3 p-4 lg:col-span-1">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
            <Wallet className="size-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-500 dark:text-slate-400">Monthly rent roll</p>
            <p className="truncate text-xl font-bold text-slate-900 dark:text-white">
              {formatPaisa(potentialRent)}
            </p>
          </div>
        </Card>
      </section>

      {formOpen ? (
        <UnitForm key={editingUnit?.id ?? 'new-unit'} unit={editingUnit} onDone={closeForm} />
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

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 sm:inline-flex dark:border-slate-800 dark:bg-slate-900">
          {filterTabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold transition ${
                statusFilter === tab.key
                  ? 'bg-brand-700 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {tab.label}
              <span className={`text-[11px] ${statusFilter === tab.key ? 'text-brand-100' : 'text-slate-400'}`}>
                {tab.count}
              </span>
            </button>
          ))}
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 self-start text-sm text-slate-600 sm:self-auto dark:text-slate-300">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(event) => setShowArchived(event.target.checked)}
            className="size-4 rounded border-slate-300 accent-brand-700 dark:border-slate-600"
          />
          Show archived units
        </label>
      </div>

      {unitsQuery.isLoading ? <LoadingBlock label="Loading units..." /> : null}
      {unitsQuery.isError ? (
        <ErrorBlock
          message={getApiError(unitsQuery.error).message}
          onRetry={() => void unitsQuery.refetch()}
        />
      ) : null}

      {!unitsQuery.isLoading && !unitsQuery.isError && allUnits.length === 0 ? (
        <EmptyBlock
          icon={Building2}
          title="No units yet"
          text="Add the rooms or floors you rent out. Two default units are normally created automatically."
          action={
            <Button size="sm" onClick={openCreate}>
              <Plus className="size-4" aria-hidden="true" /> Add unit
            </Button>
          }
        />
      ) : null}

      {!unitsQuery.isLoading && !unitsQuery.isError && allUnits.length > 0 && visibleUnits.length === 0 ? (
        <EmptyBlock
          icon={DoorOpen}
          title={statusFilter === 'occupied' ? 'No occupied units' : statusFilter === 'vacant' ? 'No vacant units' : 'No units to show'}
          text="Try a different filter or add another unit."
        />
      ) : null}

      <section aria-label="Units" className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {visibleUnits.map((unit) => {
          const archiving = archiveMutation.isPending && archiveMutation.variables === unit.id;
          const restoring = restoreMutation.isPending && restoreMutation.variables === unit.id;
          return (
            <Card key={unit.id} className={`flex flex-col ${unit.isArchived ? 'opacity-75' : ''}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate font-semibold text-slate-900 dark:text-white">{unit.name}</h3>
                    <Badge tone="neutral">{unit.unitNumber}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {floorLabels[unit.floor] ?? unit.floor}
                  </p>
                </div>
                {unit.isArchived ? (
                  <Badge tone="neutral">Archived</Badge>
                ) : unit.occupied ? (
                  <Badge tone="success">Occupied</Badge>
                ) : (
                  <Badge tone="brand">Vacant</Badge>
                )}
              </div>

              {unit.occupied && unit.activeTenancy ? (
                <div className="mt-4 rounded-xl border border-green-200 bg-green-50/70 p-3 dark:border-green-900/50 dark:bg-green-950/30">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                    <UserRound className="size-4 text-green-700 dark:text-green-400" aria-hidden="true" />
                    <span className="truncate">{unit.activeTenancy.tenantName}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    {formatPaisa(unit.activeTenancy.monthlyRentPaisa)} / month · due day {unit.activeTenancy.dueDay}
                  </p>
                  <Link
                    to={`/tenants?tenantId=${encodeURIComponent(unit.activeTenancy.tenantId)}`}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300"
                  >
                    View tenant profile
                  </Link>
                </div>
              ) : (
                <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-3 dark:border-slate-700">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {unit.isArchived
                      ? 'This unit is archived and hidden from new tenancies.'
                      : 'Available for a new tenant.'}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                    {formatPaisa(unit.monthlyRentPaisa)} / month
                    <span className="ml-1 text-xs font-normal text-slate-500 dark:text-slate-400">
                      · due day {unit.dueDay}
                    </span>
                  </p>
                </div>
              )}

              {unit.notes ? (
                <p className="mt-3 whitespace-pre-line text-xs text-slate-500 dark:text-slate-400">{unit.notes}</p>
              ) : null}

              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                {!unit.isArchived ? (
                  <Button variant="secondary" size="sm" onClick={() => openEdit(unit)}>
                    <Pencil className="size-4" aria-hidden="true" /> Edit
                  </Button>
                ) : null}
                {!unit.isArchived && !unit.occupied ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    className="border-red-200 text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:text-red-300 dark:hover:bg-red-950/40"
                    onClick={() => handleArchive(unit)}
                    disabled={archiving}
                  >
                    {archiving ? <Spinner className="size-4" /> : <Trash2 className="size-4" aria-hidden="true" />}
                    Archive
                  </Button>
                ) : null}
                {unit.isArchived ? (
                  <Button variant="secondary" size="sm" onClick={() => restoreMutation.mutate(unit.id)} disabled={restoring}>
                    {restoring ? <Spinner className="size-4" /> : <RotateCcw className="size-4" aria-hidden="true" />}
                    Restore
                  </Button>
                ) : null}
              </div>
            </Card>
          );
        })}
      </section>
    </>
  );
}
