export interface AdvanceCreditDto {
  id: string;
  tenancyId: string;
  tenantId: string;
  unitId: string;
  balancePaisa: number;
  history: AdvanceHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface AdvanceHistoryEntry {
  id: string;
  type: 'credit' | 'debit';
  amountPaisa: number;
  description: string;
  relatedPaymentId: string | null;
  relatedInvoiceId: string | null;
  billingMonth: string | null;
  createdAt: string;
}