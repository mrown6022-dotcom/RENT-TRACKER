import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { FileText, Loader2, Plus, Trash2, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { PageHeader } from '../components/ui/PageHeader';
import { Select } from '../components/ui/Field';
import { Spinner } from '../components/ui/Spinner';
import * as reportsApi from '../features/reports/reportsApi';
import { getApiError } from '../lib/api/errors';
import { formatPaisa } from '../lib/format';
import type { ExpenseCategory, ExpenseDto } from '../types/expenses';

const CATEGORIES: { value: ExpenseCategory; label: string; icon: LucideIcon }[] = [
  { value: 'maintenance', label: 'Maintenance', icon: FileText },
  { value: 'repairs', label: 'Repairs', icon: FileText },
  { value: 'plumbing', label: 'Plumbing', icon: FileText },
  { value: 'electricity', label: 'Electricity', icon: FileText },
  { value: 'water', label: 'Water', icon: FileText },
  { value: 'property_taxes', label: 'Property Taxes', icon: FileText },
  { value: 'renovation', label: 'Renovation', icon: FileText },
  { value: 'other', label: 'Other', icon: FileText },
];

function LoadingBlockWithLabel({ label }: { label: string }) {
  return (
    <Card className="flex flex-col items-center justify-center gap-3 py-12 text-center">
      <Spinner className="size-6" />
      <p className="text-sm text-slate-500 dark:text-slate-400">{label}</p>
    </Card>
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

function ExpenseForm({
  expense,
  onDone,
}: {
  expense: ExpenseDto | null;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const isEdit = Boolean(expense);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(expenseSchema),
    defaultValues: {
      category: 'maintenance',
      amountPaisa: 0,
      date: new Date().toISOString().slice(0, 10),
      unitId: '',
      description: '',
      receiptUrl: '',
    },
  });

  const mutation = useMutation<ExpenseDto, Error, {
    category: ExpenseCategory;
    amountPaisa: number;
    date: string;
    unitId?: string;
    description?: string;
    receiptUrl?: string;
  }>({
    mutationFn: async (values) => {
      const payload = {
        category: values.category,
        amountPaisa: Math.round(values.amountPaisa * 100),
        date: values.date,
        unitId: values.unitId || undefined,
        description: values.description || undefined,
        receiptUrl: values.receiptUrl || undefined,
      };
      if (!expense) return reportsApi.createExpense(payload);
      return reportsApi.updateExpense(expense.id, payload);
    },
    onMutate: () => setServerError(null),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['expenses'] });
      onDone();
    },
    onError: (error) => setServerError(getApiError(error).message),
  });

  return (
    <Card className="mb-5 border-brand-200 dark:border-brand-900/60">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="font-semibold text-slate-900 dark:text-white">{isEdit ? 'Edit expense' : 'Add expense'}</h2>
        <button type="button" onClick={onDone} className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400">Close</button>
      </div>
      <form className="space-y-4" onSubmit={handleSubmit((values) => mutation.mutate(values))} noValidate>
        {serverError ? <Alert tone="error">{serverError}</Alert> : null}
        <Select label="Category" error={errors.category?.message} {...register('category')}>
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </Select>
        <Input
          label="Amount (PKR)"
          type="number"
          step="0.01"
          min="0.01"
          error={errors.amountPaisa?.message}
          {...register('amountPaisa', { valueAsNumber: true })}
        />
        <Input
          label="Date"
          type="date"
          error={errors.date?.message}
          {...register('date')}
        />
        <Input
          label="Unit (optional)"
          placeholder="Select unit"
          error={errors.unitId?.message}
          {...register('unitId')}
        />
        <Input
          label="Description (optional)"
          error={errors.description?.message}
          {...register('description')}
        />
        <Input
          label="Receipt URL (optional)"
          type="url"
          placeholder="https://..."
          error={errors.receiptUrl?.message}
          {...register('receiptUrl')}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : (isEdit ? 'Save' : 'Add')}
          </Button>
          <Button variant="secondary" onClick={onDone}>Cancel</Button>
        </div>
      </form>
    </Card>
  );
}

const expenseSchema = z.object({
  category: z.enum(['maintenance', 'repairs', 'plumbing', 'electricity', 'water', 'property_taxes', 'renovation', 'other']),
  amountPaisa: z.number({ message: 'Enter the amount' }).positive('Amount must be greater than zero'),
  date: z.string().min(1, 'Date is required'),
  unitId: z.string().optional(),
  description: z.string().max(500).optional(),
  receiptUrl: z.string().url().optional().or(z.literal('')),
});

function ExpenseItem({
  expense,
  onEdit,
  onDelete,
}: {
  expense: ExpenseDto;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const cat = CATEGORIES.find((c) => c.value === expense.category);
  return (
    <Card key={expense.id} className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
          {cat?.icon ? <cat.icon className="size-5" aria-hidden="true" /> : <FileText className="size-5" aria-hidden="true" />}
        </div>
        <div className="min-w-0">
          <h3 className="truncate font-semibold text-slate-900 dark:text-white">{cat?.label ?? expense.category}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {new Date(expense.date).toLocaleDateString('en-GB')} · {expense.unitName ?? 'No unit'}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <span className="font-semibold tabular-nums text-slate-900 dark:text-white whitespace-nowrap">{formatPaisa(expense.amountPaisa)}</span>
        <Button variant="secondary" size="sm" onClick={onEdit}>
          <FileText className="size-4" aria-hidden="true" />
        </Button>
        <Button variant="secondary" size="sm" className="border-red-200 text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:text-red-300 dark:hover:bg-red-950/40" onClick={onDelete}>
          <Trash2 className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </Card>
  );
}

export function ExpensesPage() {
  const queryClient = useQueryClient();
  const [editingExpense, setEditingExpense] = useState<ExpenseDto | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const expensesQuery = useQuery({
    queryKey: ['expenses'],
    queryFn: () => reportsApi.listExpenses(),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => reportsApi.deleteExpense(id),
    onMutate: () => setActionError(null),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['expenses'] }),
    onError: (error) => setActionError(getApiError(error).message),
  });

  const expenses = expensesQuery.data?.items ?? [];

  return (
    <>
      <PageHeader
        title="Expenses"
        description="Track property maintenance and operational expenses by category."
        actions={
          <Button size="sm" onClick={() => { setEditingExpense(null); setIsAdding(true); }}>
            <Plus className="size-4" aria-hidden="true" /> Add expense
          </Button>
        }
      />

      {actionError ? (
        <Alert tone="error" className="mb-4">
          <div className="flex items-start justify-between gap-3">
            <span>{actionError}</span>
            <button type="button" onClick={() => setActionError(null)} className="shrink-0 text-xs font-semibold underline underline-offset-2">Dismiss</button>
          </div>
        </Alert>
      ) : null}

      {editingExpense ? (
        <ExpenseForm key={editingExpense.id} expense={editingExpense} onDone={() => { setEditingExpense(null); setIsAdding(false); }} />
      ) : isAdding ? (
        <ExpenseForm key="new-expense" expense={null} onDone={() => setIsAdding(false)} />
      ) : null}

      <section aria-label="Expenses list" className="space-y-3">
        {expensesQuery.isLoading ? (
          <LoadingBlockWithLabel label="Loading expenses..." />
        ) : expensesQuery.isError ? (
          <ErrorBlockWithRetry message={getApiError(expensesQuery.error).message} onRetry={() => void expensesQuery.refetch()} />
        ) : expenses.length === 0 ? (
          <EmptyBlockWithAction
            icon={FileText}
            title="No expenses recorded"
            text="Add your first maintenance or operational expense."
            action={
              <Button size="sm" onClick={() => { setEditingExpense(null); setIsAdding(true); }}>
                <Plus className="size-4" aria-hidden="true" /> Add expense
              </Button>
            }
          />
        ) : (
          expenses.map((expense) => (
            <ExpenseItem
              key={expense.id}
              expense={expense}
              onEdit={() => setEditingExpense(expense)}
              onDelete={() => {
                if (window.confirm(`Delete ${CATEGORIES.find(c => c.value === expense.category)?.label ?? expense.category} expense of ${formatPaisa(expense.amountPaisa)}?`)) {
                  deleteMutation.mutate(expense.id);
                }
              }}
            />
          ))
        )}
      </section>
    </>
  );
}