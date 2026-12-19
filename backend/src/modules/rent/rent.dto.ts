import { utcToDateOnly, todayKarachi } from '../../utils/dates.js';

export type InvoiceStatus = 'paid' | 'partial' | 'overdue' | 'pending';

interface InvoiceLike {
  _id: { toString(): string };
  tenancyId: { toString(): string };
  tenantId: { toString(): string };
  unitId: { toString(): string };
  billingMonth: string;
  expectedPaisa: number;
  paidPaisa: number;
  dueDate: Date;
  notes: string;
  adjustmentReason: string;
  createdAt: Date;
  updatedAt: Date;
}

export function invoiceBalancePaisa(invoice: Pick<InvoiceLike, 'expectedPaisa' | 'paidPaisa'>): number {
  return Math.max(0, invoice.expectedPaisa - invoice.paidPaisa);
}

export function deriveInvoiceStatus(
  invoice: Pick<InvoiceLike, 'expectedPaisa' | 'paidPaisa' | 'dueDate'>,
  today = todayKarachi(),
): InvoiceStatus {
  if (invoice.paidPaisa >= invoice.expectedPaisa) {
    return 'paid';
  }
  if (utcToDateOnly(invoice.dueDate) < today) {
    return 'overdue';
  }
  if (invoice.paidPaisa > 0) {
    return 'partial';
  }
  return 'pending';
}

export function toInvoiceDto(invoice: InvoiceLike) {
  return {
    id: invoice._id.toString(),
    tenancyId: invoice.tenancyId.toString(),
    tenantId: invoice.tenantId.toString(),
    unitId: invoice.unitId.toString(),
    billingMonth: invoice.billingMonth,
    expectedPaisa: invoice.expectedPaisa,
    paidPaisa: invoice.paidPaisa,
    balancePaisa: invoiceBalancePaisa(invoice),
    status: deriveInvoiceStatus(invoice),
    dueDate: invoice.dueDate,
    notes: invoice.notes,
    adjustmentReason: invoice.adjustmentReason,
    createdAt: invoice.createdAt,
    updatedAt: invoice.updatedAt,
  };
}

export type InvoiceDto = ReturnType<typeof toInvoiceDto>;
