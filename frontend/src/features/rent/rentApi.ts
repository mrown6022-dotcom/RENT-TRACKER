import { client } from '../../lib/api/client';
import type { ApiSuccess } from '../../types/api';
import type {
  InvoiceDetail,
  InvoiceListResponse,
  PaymentMethod,
  PaymentView,
} from '../../types/rental';

function enc(value: string): string {
  return encodeURIComponent(value);
}

export async function listInvoices(params: {
  month?: string;
  year?: string;
  status?: string;
}): Promise<InvoiceListResponse> {
  const res = await client.get<ApiSuccess<InvoiceListResponse>>('/rent-invoices', {
    params: {
      ...(params.month ? { month: params.month } : {}),
      ...(params.year ? { year: params.year } : {}),
    },
  });
  return res.data.data;
}

export async function getInvoice(id: string): Promise<InvoiceDetail> {
  const res = await client.get<ApiSuccess<InvoiceDetail>>(`/rent-invoices/${enc(id)}`);
  return res.data.data;
}

export async function generateInvoices(
  billingMonth: string,
): Promise<{ billingMonth: string; activeTenancies: number; created: number; existing: number; skipped: number }> {
  const res = await client.post<
    ApiSuccess<{ billingMonth: string; activeTenancies: number; created: number; existing: number; skipped: number }>
  >('/rent-invoices/generate', { billingMonth });
  return res.data.data;
}

export async function adjustInvoice(
  id: string,
  input: { expectedPaisa: number; reason: string },
): Promise<InvoiceDetail> {
  const res = await client.patch<ApiSuccess<InvoiceDetail>>(`/rent-invoices/${enc(id)}/adjust`, input);
  return res.data.data;
}

export interface CreatePaymentInput {
  tenancyId: string;
  amountPaisa: number;
  paidAt: string;
  method: PaymentMethod;
  reference: string;
  notes: string;
  billingMonth?: string;
}

export async function listPayments(
  params: {
    tenancyId?: string;
    tenantId?: string;
    unitId?: string;
    method?: string;
    from?: string;
    to?: string;
    search?: string;
  } = {},
): Promise<PaymentView[]> {
  const res = await client.get<ApiSuccess<PaymentView[]>>('/payments', { params });
  return res.data.data;
}

export async function createPayment(input: CreatePaymentInput): Promise<PaymentView> {
  const res = await client.post<ApiSuccess<PaymentView>>('/payments', input);
  return res.data.data;
}

export async function allocatePayment(
  id: string,
  input: { billingMonth: string; amountPaisa?: number },
): Promise<PaymentView> {
  const res = await client.post<ApiSuccess<PaymentView>>(`/payments/${enc(id)}/allocate`, input);
  return res.data.data;
}

export async function removeAllocation(
  paymentId: string,
  allocationId: string,
  reason: string,
): Promise<PaymentView> {
  const res = await client.post<ApiSuccess<PaymentView>>(
    `/payments/${enc(paymentId)}/allocations/${enc(allocationId)}/remove`,
    { reason },
  );
  return res.data.data;
}

export async function reversePayment(id: string, reason: string): Promise<PaymentView> {
  const res = await client.post<ApiSuccess<PaymentView>>(`/payments/${enc(id)}/reverse`, { reason });
  return res.data.data;
}

export async function refundPayment(
  id: string,
  input: { amountPaisa: number; reason: string; date?: string },
): Promise<PaymentView> {
  const res = await client.post<ApiSuccess<PaymentView>>(`/payments/${enc(id)}/refund`, input);
  return res.data.data;
}

export async function correctPayment(
  id: string,
  input: {
    reason: string;
    amountPaisa?: number;
    paidAt?: string;
    method?: PaymentMethod;
    reference?: string;
    notes?: string;
  },
): Promise<PaymentView> {
  const res = await client.patch<ApiSuccess<PaymentView>>(`/payments/${enc(id)}`, input);
  return res.data.data;
}

/** Downloads the PDF receipt as a blob and triggers a browser save. */
export async function downloadPaymentReceipt(id: string, receiptNumber: string): Promise<void> {
  const res = await client.get<Blob>(`/payments/${enc(id)}/receipt`, { responseType: 'blob' });
  const url = URL.createObjectURL(res.data);
  const link = document.createElement('a');
  link.href = url;
  link.download = `ROMA-Receipt-${receiptNumber}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2_000);
}
