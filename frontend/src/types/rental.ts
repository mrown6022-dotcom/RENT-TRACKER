export interface Property {
  id: string;
  name: string;
  address: string;
  createdAt: string;
  updatedAt: string;
}

export type UnitFloor = 'ground' | 'first' | 'other';

export type LeaseStatus = 'active' | 'expiring_soon' | 'expired' | 'ended' | 'renewed';

export interface TenancyRenewal {
  renewedAt: string;
  previousLeaseEndDate: string | null;
  newLeaseEndDate: string;
  previousRentPaisa: number;
  newRentPaisa: number;
  notes: string;
}

export interface Tenancy {
  id: string;
  tenantId: string;
  unitId: string;
  monthlyRentPaisa: number;
  dueDay: number;
  securityDepositPaisa: number;
  moveInDate: string;
  leaseStartDate: string;
  leaseEndDate: string | null;
  status: 'active' | 'ended';
  leaseStatus: LeaseStatus;
  moveOutDate: string | null;
  endReason: string;
  renewalHistory: TenancyRenewal[];
  createdAt: string;
  updatedAt: string;
}

export interface TenancyView extends Tenancy {
  tenantName: string;
  tenantPhone: string;
  unitName: string;
  unitNumber: string;
}

export interface UnitView {
  id: string;
  name: string;
  unitNumber: string;
  floor: UnitFloor;
  monthlyRentPaisa: number;
  dueDay: number;
  notes: string;
  isArchived: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  occupied: boolean;
  occupancyStatus: 'occupied' | 'vacant';
  currentTenant: string | null;
  activeTenancy: (Tenancy & { tenantName: string; tenantPhone: string }) | null;
}

export interface Tenant {
  id: string;
  fullName: string;
  phone: string;
  cnic: string;
  emergencyContact: string;
  notes: string;
  status: 'active' | 'archived';
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TenantListItem extends Tenant {
  unitId: string | null;
  unitName: string | null;
  unitNumber: string | null;
  currentTenancy: (Tenancy & { unitName: string; unitNumber: string }) | null;
}

export interface TenantProfile {
  tenant: Tenant;
  currentTenancy: (Tenancy & { unitName: string; unitNumber: string }) | null;
  tenancyHistory: Array<Tenancy & { unitName: string; unitNumber: string }>;
}

export type InvoiceStatus = 'pending' | 'partial' | 'overdue' | 'paid';

export interface RentInvoice {
  id: string;
  tenancyId: string;
  tenantId: string;
  unitId: string;
  billingMonth: string;
  expectedPaisa: number;
  paidPaisa: number;
  balancePaisa: number;
  status: InvoiceStatus;
  dueDate: string;
  notes: string;
  adjustmentReason: string;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceView extends RentInvoice {
  tenantName: string;
  tenantPhone: string;
  unitName: string;
  unitNumber: string;
}

export interface InvoiceAllocationView {
  id: string;
  paymentId: string;
  receiptNumber: string;
  amountPaisa: number;
  method: string;
  paidAt: string;
}

export interface InvoiceDetail extends InvoiceView {
  allocations: InvoiceAllocationView[];
}

export interface InvoiceTotals {
  expectedPaisa: number;
  collectedPaisa: number;
  outstandingPaisa: number;
  collectionRate: number | null;
  count: number;
  paidCount: number;
  partialCount: number;
  pendingCount: number;
  overdueCount: number;
}

export interface InvoiceListResponse {
  scope: { month?: string; year?: string; label: string };
  months: string[];
  invoices: InvoiceView[];
  totals: InvoiceTotals;
}

export type PaymentMethod =
  | 'cash'
  | 'bank_transfer'
  | 'easypaisa'
  | 'jazzcash'
  | 'cheque'
  | 'other';

export interface PaymentRefund {
  id: string;
  amountPaisa: number;
  reason: string;
  date: string;
  createdAt: string;
}

export interface PaymentHistoryEntry {
  id: string;
  action: 'corrected' | 'reversed' | 'refunded' | 'deallocation';
  reason: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  at: string;
}

export interface PaymentAllocationView {
  id: string;
  invoiceId: string;
  billingMonth: string;
  amountPaisa: number;
  status: 'active' | 'reversed';
  reversedAt: string | null;
  reason: string;
  createdAt: string;
}

export interface PaymentView {
  id: string;
  receiptNumber: string;
  tenancyId: string;
  tenantId: string;
  tenantName: string;
  unitId: string;
  unitName: string;
  unitNumber: string;
  amountPaisa: number;
  allocatedPaisa: number;
  unallocatedPaisa: number;
  refundedPaisa: number;
  paidAt: string;
  method: PaymentMethod;
  reference: string;
  notes: string;
  status: 'active' | 'reversed';
  reversedAt: string | null;
  reversalReason: string;
  refunds: PaymentRefund[];
  history: PaymentHistoryEntry[];
  allocations: PaymentAllocationView[];
  createdAt: string;
  updatedAt: string;
}

export type IncreaseType = 'percentage' | 'fixed';
export type IncreaseFrequency = 'monthly' | 'quarterly' | 'semi_annual' | 'yearly' | 'custom';
export type ApprovalMode = 'automatic' | 'confirm';
export type RentIncreaseStatus = 'disabled' | 'ended' | 'due' | 'scheduled';

export interface RentIncreasePreviewEntry {
  effectiveDate: string;
  previousRentPaisa: number;
  newRentPaisa: number;
  increasePaisa: number;
}

export interface RentIncreasePreview {
  currentRentPaisa: number;
  newRentPaisa: number;
  increasePaisa: number;
  increasePercent: number;
  effectiveDate: string;
  frequency: IncreaseFrequency;
  intervalMonths: number;
  approvalMode: ApprovalMode;
  schedule: RentIncreasePreviewEntry[];
}

export interface RentIncreasePolicyView {
  id: string;
  tenancyId: string;
  tenantId: string;
  unitId: string;
  tenantName: string;
  tenantPhone: string;
  unitName: string;
  unitNumber: string;
  tenancyStatus: string;
  enabled: boolean;
  increaseType: IncreaseType;
  increaseValue: number;
  frequency: IncreaseFrequency;
  customIntervalMonths: number | null;
  intervalMonths: number;
  startDate: string;
  approvalMode: ApprovalMode;
  reminderEnabled: boolean;
  nextEffectiveDate: string | null;
  lastAppliedEffectiveDate: string | null;
  appliedCount: number;
  currentRentPaisa: number;
  status: RentIncreaseStatus;
  due: boolean;
  preview: RentIncreasePreview;
  createdAt: string;
  updatedAt: string;
}

export interface RentIncreaseHistoryEntry {
  id: string;
  tenancyId: string;
  tenantName: string;
  unitName: string;
  unitNumber: string;
  previousRentPaisa: number;
  newRentPaisa: number;
  increasePaisa: number;
  effectiveDate: string;
  reason: string;
  note: string;
  createdAt: string;
}

export interface UpcomingIncrease {
  id: string;
  tenancyId: string;
  tenantName: string;
  unitName: string;
  nextEffectiveDate: string;
  newRentPaisa: number;
  frequency: IncreaseFrequency;
}

export interface UpsertPolicyInput {
  tenancyId: string;
  enabled?: boolean;
  increaseType: IncreaseType;
  increaseValue: number;
  frequency: IncreaseFrequency;
  customIntervalMonths?: number | null;
  startDate: string;
  approvalMode?: ApprovalMode;
  reminderEnabled?: boolean;
}

export interface ApplyIncreaseInput {
  newRentPaisa?: number;
  note?: string;
}

export interface ManualAdjustmentInput {
  newRentPaisa: number;
  effectiveDate?: string;
  reason: string;
}
