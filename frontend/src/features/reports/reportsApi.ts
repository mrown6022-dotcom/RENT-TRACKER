import { client } from '../../lib/api/client';
import type { ApiSuccess } from '../../types/api';
import type { ExpenseDto, ListExpensesQuery } from '../../types/expenses';

function enc(value: string): string {
  return encodeURIComponent(value);
}

export async function listExpenses(params: ListExpensesQuery = {}): Promise<{ items: ExpenseDto[]; total: number; page: number; limit: number; totalPages: number }> {
  const res = await client.get<ApiSuccess<{ items: ExpenseDto[]; total: number; page: number; limit: number; totalPages: number }>>('/expenses', { params });
  return res.data.data;
}

export async function createExpense(input: {
  category: string;
  amountPaisa: number;
  date: string;
  unitId?: string;
  description?: string;
  receiptUrl?: string;
}): Promise<ExpenseDto> {
  const res = await client.post<ApiSuccess<ExpenseDto>>('/expenses', input);
  return res.data.data;
}

export async function updateExpense(id: string, input: {
  category?: string;
  amountPaisa?: number;
  date?: string;
  unitId?: string | null;
  description?: string;
  receiptUrl?: string;
}): Promise<ExpenseDto> {
  const res = await client.patch<ApiSuccess<ExpenseDto>>(`/expenses/${enc(id)}`, input);
  return res.data.data;
}

export async function deleteExpense(id: string): Promise<{ deleted: boolean }> {
  await client.delete(`/expenses/${enc(id)}`);
  return { deleted: true };
}

export async function downloadReport(reportType: string, params: Record<string, string>): Promise<Blob> {
  const res = await client.get(`/reports/${reportType}`, { params, responseType: 'blob' });
  return res.data;
}

export async function previewReport(reportType: string, params: Record<string, string>): Promise<unknown> {
  const res = await client.get<ApiSuccess<unknown>>(`/reports/${reportType}`, { params });
  return res.data.data;
}