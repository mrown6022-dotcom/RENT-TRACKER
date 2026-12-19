import { client } from '../../lib/api/client';
import type { ApiSuccess } from '../../types/api';
import type { AdvanceCreditDto } from '../../types/advance';

function enc(value: string): string {
  return encodeURIComponent(value);
}

export async function listAdvances(params: { tenancyId?: string; tenantId?: string; limit?: number; page?: number } = {}): Promise<{ items: AdvanceCreditDto[]; total: number; page: number; limit: number; totalPages: number }> {
  const res = await client.get<ApiSuccess<{ items: AdvanceCreditDto[]; total: number; page: number; limit: number; totalPages: number }>>('/payments/advances', { params });
  return res.data.data;
}

export async function getAdvanceByTenancy(tenancyId: string): Promise<AdvanceCreditDto> {
  const res = await client.get<ApiSuccess<AdvanceCreditDto>>(`/payments/advances/${enc(tenancyId)}`);
  return res.data.data;
}

export async function adjustAdvance(tenancyId: string, input: { amountPaisa: number; type: 'credit' | 'debit'; description: string; billingMonth?: string }): Promise<AdvanceCreditDto> {
  const res = await client.post<ApiSuccess<AdvanceCreditDto>>(`/payments/advances/${enc(tenancyId)}/adjust`, input);
  return res.data.data;
}