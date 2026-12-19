import mongoose from 'mongoose';
import type { Types } from 'mongoose';
import { logAudit } from '../../utils/audit.js';
import { ApiError } from '../../utils/ApiError.js';
import { dateOnlyToUtc, todayKarachi, utcToDateOnly } from '../../utils/dates.js';
import { formatPkr } from '../../utils/money.js';
import { assertObjectId } from '../../utils/objectId.js';
import { ensureInvoiceForMonth, recalculateInvoicePaid } from '../rent/rent.service.js';
import { RentInvoiceModel } from '../rent/rentInvoice.model.js';
import { TenancyModel } from '../tenancies/tenancy.model.js';
import { TenantModel } from '../tenants/tenant.model.js';
import { RentalUnitModel } from '../units/unit.model.js';
import { PaymentAllocationModel } from './paymentAllocation.model.js';
import { AdvanceCreditModel } from './advanceCredit.model.js';
import { PaymentModel, type PaymentDocument } from './payment.model.js';
import type {
  AllocatePaymentInput,
  CorrectPaymentInput,
  CreatePaymentInput,
  DeallocateInput,
  ListPaymentsQuery,
  RefundPaymentInput,
  ReversePaymentInput,
} from './payment.schema.js';

interface PaymentLike {
  _id: Types.ObjectId;
  receiptNumber: string;
  tenancyId: Types.ObjectId;
  tenantId: Types.ObjectId;
  unitId: Types.ObjectId;
  amountPaisa: number;
  paidAt: Date;
  method: string;
  reference: string;
  notes: string;
  refundedPaisa: number;
  refunds: Array<{ _id?: Types.ObjectId; amountPaisa: number; reason: string; date: Date; createdAt: Date }>;
  reversedAt?: Date | null;
  reversalReason: string;
  history: Array<{
    _id?: Types.ObjectId;
    action: string;
    reason: string;
    before?: unknown;
    after?: unknown;
    at: Date;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

async function getActiveAllocationTotal(paymentId: Types.ObjectId): Promise<number> {
  const result = await PaymentAllocationModel.aggregate<{ total: number }>([
    { $match: { paymentId, status: 'active' } },
    { $group: { _id: null, total: { $sum: '$amountPaisa' } } },
  ]);
  return result[0]?.total ?? 0;
}

/** Get or create advance credit record for a tenancy. */
async function getOrCreateAdvanceCredit(ownerId: Types.ObjectId, tenancyId: Types.ObjectId): Promise<{ balancePaisa: number; _id: Types.ObjectId }> {
  let credit = await AdvanceCreditModel.findOne({ ownerId, tenancyId });
  if (!credit) {
    const tenancy = await TenancyModel.findById(tenancyId).select('tenantId unitId ownerId');
    if (!tenancy) throw new ApiError(404, 'NOT_FOUND', 'Tenancy not found');
    credit = await AdvanceCreditModel.create({
      ownerId,
      tenancyId,
      tenantId: tenancy.tenantId,
      unitId: tenancy.unitId,
      balancePaisa: 0,
      history: [],
    });
  }
  return { balancePaisa: credit.balancePaisa, _id: credit._id };
}

/** Apply advance credit to an invoice, returning the amount applied and updated balance. */
async function applyAdvanceToInvoice(
  ownerId: Types.ObjectId,
  tenancyId: Types.ObjectId,
  invoiceId: Types.ObjectId,
  billingMonth: string,
  paymentId: Types.ObjectId,
): Promise<{ applied: number; remainingBalance: number }> {
  const credit = await AdvanceCreditModel.findOne({ ownerId, tenancyId });
  if (!credit || credit.balancePaisa <= 0) return { applied: 0, remainingBalance: 0 };

  const invoice = await RentInvoiceModel.findById(invoiceId);
  if (!invoice) return { applied: 0, remainingBalance: credit.balancePaisa };

  const outstanding = Math.max(0, invoice.expectedPaisa - invoice.paidPaisa);
  if (outstanding <= 0) return { applied: 0, remainingBalance: credit.balancePaisa };

  const toApply = Math.min(credit.balancePaisa, outstanding);
  
  // Create allocation from advance
  await PaymentAllocationModel.create({
    ownerId,
    paymentId,
    invoiceId,
    tenancyId,
    amountPaisa: toApply,
    status: 'active',
  });

  // Update invoice paid amount
  invoice.paidPaisa += toApply;
  await invoice.save();

  // Update advance credit
  credit.balancePaisa -= toApply;
  credit.history.push({
    type: 'debit',
    amountPaisa: toApply,
    description: `Applied to ${invoice.billingMonth} rent`,
    relatedPaymentId: paymentId,
    relatedInvoiceId: invoice._id,
    billingMonth: invoice.billingMonth,
  });
  await credit.save();

  await recalculateInvoicePaid(invoiceId);
  return { applied: toApply, remainingBalance: credit.balancePaisa };
}

/** Add credit to advance balance (when payment exceeds invoice outstanding). */
async function addAdvanceCredit(
  ownerId: Types.ObjectId,
  tenancyId: Types.ObjectId,
  paymentId: Types.ObjectId,
  amountPaisa: number,
  billingMonth: string,
  description: string,
): Promise<number> {
  const { _id } = await getOrCreateAdvanceCredit(ownerId, tenancyId);
  const credit = await AdvanceCreditModel.findById(_id);
  if (!credit) throw new ApiError(500, 'INTERNAL_ERROR', 'Failed to create advance credit');

  credit.balancePaisa += amountPaisa;
  credit.history.push({
    type: 'credit',
    amountPaisa,
    description,
    relatedPaymentId: paymentId,
    billingMonth,
  });
  await credit.save();
  return credit.balancePaisa;
}

async function nextReceiptNumber(): Promise<string> {
  const counters = mongoose.connection.collection<{ _id: string; seq: number }>('counters');
  const updated = await counters.findOneAndUpdate(
    { _id: 'receipt' },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after' },
  );
  const seq = updated?.seq ?? 1;
  return `ROMA-R-${String(seq).padStart(6, '0')}`;
}

function buildViews<T extends PaymentLike>(
  payments: T[],
  allocations: Array<{
    _id: Types.ObjectId;
    paymentId: Types.ObjectId;
    invoiceId: Types.ObjectId;
    amountPaisa: number;
    status: string;
    reversedAt: Date | null | undefined;
    reason: string;
    createdAt: Date;
  }>,
  tenantMap: Map<string, string>,
  unitMap: Map<string, { name: string; unitNumber: string }>,
  invoiceMonthMap: Map<string, string>,
) {
  return payments.map((payment) => {
    const paymentAllocations = allocations.filter(
      (allocation) => allocation.paymentId.toString() === payment._id.toString(),
    );
    const allocatedPaisa = paymentAllocations
      .filter((allocation) => allocation.status === 'active')
      .reduce((sum, allocation) => sum + allocation.amountPaisa, 0);
    const unallocatedPaisa = payment.reversedAt
      ? 0
      : Math.max(0, payment.amountPaisa - payment.refundedPaisa - allocatedPaisa);
    const unit = unitMap.get(payment.unitId.toString());
    return {
      id: payment._id.toString(),
      receiptNumber: payment.receiptNumber,
      tenancyId: payment.tenancyId.toString(),
      tenantId: payment.tenantId.toString(),
      tenantName: tenantMap.get(payment.tenantId.toString()) ?? 'Unknown tenant',
      unitId: payment.unitId.toString(),
      unitName: unit?.name ?? 'Unknown unit',
      unitNumber: unit?.unitNumber ?? '',
      amountPaisa: payment.amountPaisa,
      allocatedPaisa,
      unallocatedPaisa,
      refundedPaisa: payment.refundedPaisa,
      paidAt: payment.paidAt,
      method: payment.method,
      reference: payment.reference,
      notes: payment.notes,
      status: payment.reversedAt ? ('reversed' as const) : ('active' as const),
      reversedAt: payment.reversedAt,
      reversalReason: payment.reversalReason,
      refunds: payment.refunds.map((refund) => ({
        id: refund._id?.toString() ?? '',
        amountPaisa: refund.amountPaisa,
        reason: refund.reason,
        date: refund.date,
        createdAt: refund.createdAt,
      })),
      history: payment.history.map((entry) => ({
        id: entry._id?.toString() ?? '',
        action: entry.action,
        reason: entry.reason,
        before: entry.before,
        after: entry.after,
        at: entry.at,
      })),
      allocations: paymentAllocations.map((allocation) => ({
        id: allocation._id.toString(),
        invoiceId: allocation.invoiceId.toString(),
        billingMonth: invoiceMonthMap.get(allocation.invoiceId.toString()) ?? '',
        amountPaisa: allocation.amountPaisa,
        status: allocation.status,
        reversedAt: allocation.reversedAt,
        reason: allocation.reason,
        createdAt: allocation.createdAt,
      })),
      createdAt: payment.createdAt,
      updatedAt: payment.updatedAt,
    };
  });
}

async function viewPayments<T extends PaymentLike>(payments: T[]) {
  if (payments.length === 0) {
    return [];
  }
  const paymentIds = payments.map((payment) => payment._id);
  const tenantIds = [...new Set(payments.map((payment) => payment.tenantId.toString()))];
  const unitIds = [...new Set(payments.map((payment) => payment.unitId.toString()))];
  const allocations = await PaymentAllocationModel.find({ paymentId: { $in: paymentIds } }).sort({
    createdAt: 1,
  });
  const invoiceIds = [...new Set(allocations.map((allocation) => allocation.invoiceId))];
  const [tenants, units, invoices] = await Promise.all([
    TenantModel.find({ _id: { $in: tenantIds } }),
    RentalUnitModel.find({ _id: { $in: unitIds } }),
    RentInvoiceModel.find({ _id: { $in: invoiceIds } }),
  ]);
  const tenantMap = new Map(tenants.map((tenant) => [tenant._id.toString(), tenant.fullName]));
  const unitMap = new Map(
    units.map((unit) => [unit._id.toString(), { name: unit.name, unitNumber: unit.unitNumber }]),
  );
  const invoiceMonthMap = new Map(invoices.map((invoice) => [invoice._id.toString(), invoice.billingMonth]));

  return buildViews(
    payments,
    allocations.map((allocation) => ({
      _id: allocation._id,
      paymentId: allocation.paymentId,
      invoiceId: allocation.invoiceId,
      amountPaisa: allocation.amountPaisa,
      status: allocation.status,
      reversedAt: allocation.reversedAt,
      reason: allocation.reason,
      createdAt: allocation.createdAt,
    })),
    tenantMap,
    unitMap,
    invoiceMonthMap,
  );
}

export async function getPaymentById(ownerId: string, paymentId: string) {
  const payment = await PaymentModel.findOne({
    _id: assertObjectId(paymentId, 'Payment not found'),
    ownerId: assertObjectId(ownerId, 'Owner not found'),
  });
  if (!payment) {
    throw ApiError.notFound('Payment not found');
  }
  const [view] = await viewPayments([payment]);
  if (!view) {
    throw ApiError.notFound('Payment not found');
  }
  return view;
}

async function createAllocation(
  ownerId: Types.ObjectId,
  payment: PaymentDocument,
  invoiceId: Types.ObjectId,
  amountPaisa: number,
): Promise<void> {
  await PaymentAllocationModel.create({
    ownerId,
    paymentId: payment._id,
    invoiceId,
    tenancyId: payment.tenancyId,
    amountPaisa,
    status: 'active',
  });
  await recalculateInvoicePaid(invoiceId);
}

export async function recordPayment(ownerId: string, input: CreatePaymentInput) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const tenancy = await TenancyModel.findOne({
    _id: assertObjectId(input.tenancyId, 'Tenancy not found'),
    ownerId: ownerObjectId,
  });
  if (!tenancy) {
    throw ApiError.notFound('Tenancy not found');
  }

  const receiptNumber = await nextReceiptNumber();
  const payment = await PaymentModel.create({
    ownerId: ownerObjectId,
    receiptNumber,
    tenancyId: tenancy._id,
    tenantId: tenancy.tenantId,
    unitId: tenancy.unitId,
    amountPaisa: input.amountPaisa,
    paidAt: dateOnlyToUtc(input.paidAt),
    method: input.method,
    reference: input.reference,
    notes: input.notes,
  });

  if (input.billingMonth) {
    const invoice = await ensureInvoiceForMonth(tenancy, input.billingMonth);
    
    // First, apply any existing advance credit to this invoice
    await applyAdvanceToInvoice(ownerObjectId, tenancy._id, invoice._id, input.billingMonth, payment._id);
    
    // Then allocate the payment
    const outstanding = Math.max(0, invoice.expectedPaisa - invoice.paidPaisa);
    const allocatable = Math.min(input.amountPaisa, outstanding);
    
    if (allocatable > 0) {
      await createAllocation(ownerObjectId, payment, invoice._id, allocatable);
    }
    
    // If payment exceeds outstanding, add excess as advance credit
    const excess = input.amountPaisa - allocatable;
    if (excess > 0) {
      await addAdvanceCredit(
        ownerObjectId,
        tenancy._id,
        payment._id,
        excess,
        input.billingMonth,
        `Excess from payment ${receiptNumber} for ${input.billingMonth}`
      );
    }
  } else {
    // Auto-allocate: apply advances first, then allocate payment to oldest invoices
    let remaining = input.amountPaisa;
    const invoices = await RentInvoiceModel.find({
      ownerId: ownerObjectId,
      tenancyId: tenancy._id,
    }).sort({ billingMonth: 1 });

    for (const invoice of invoices) {
      if (remaining <= 0) break;
      
      // First apply any advance credit to this invoice
      await applyAdvanceToInvoice(ownerObjectId, tenancy._id, invoice._id, invoice.billingMonth, payment._id);
      
      // Then allocate from payment
      const outstanding = Math.max(0, invoice.expectedPaisa - invoice.paidPaisa);
      if (outstanding <= 0) continue;
      
      const allocatable = Math.min(remaining, outstanding);
      if (allocatable > 0) {
        await createAllocation(ownerObjectId, payment, invoice._id, allocatable);
        remaining -= allocatable;
      }
    }
    
    // If there's remaining payment after all invoices, add as advance credit
    if (remaining > 0) {
      const currentMonth = await import('../../utils/dates.js').then(m => m.currentMonthKarachi());
      await addAdvanceCredit(
        ownerObjectId,
        tenancy._id,
        payment._id,
        remaining,
        currentMonth,
        `Excess from payment ${receiptNumber} (auto-allocated)`
      );
    }
  }

  await logAudit(ownerObjectId, {
    action: 'payment_recorded',
    entityType: 'payment',
    entityId: payment._id.toString(),
    summary: `Payment ${receiptNumber} of ${formatPkr(input.amountPaisa)} recorded (${input.method})`,
    meta: { tenancyId: tenancy._id.toString(), amountPaisa: input.amountPaisa },
  });

  return getPaymentById(ownerId, payment._id.toString());
}

export async function listPayments(ownerId: string, query: ListPaymentsQuery = {}) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const filter: Record<string, unknown> = { ownerId: ownerObjectId };
  if (query.tenancyId) filter.tenancyId = assertObjectId(query.tenancyId, 'Tenancy not found');
  if (query.tenantId) filter.tenantId = assertObjectId(query.tenantId, 'Tenant not found');
  if (query.unitId) filter.unitId = assertObjectId(query.unitId, 'Unit not found');
  if (query.method) filter.method = query.method;
  if (query.from || query.to) {
    const range: Record<string, Date> = {};
    if (query.from) range.$gte = dateOnlyToUtc(query.from);
    if (query.to) range.$lte = dateOnlyToUtc(query.to);
    filter.paidAt = range;
  }
  if (query.search) {
    const escaped = query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    const matchingTenants = await TenantModel.find({
      ownerId: ownerObjectId,
      $or: [{ fullName: regex }, { phone: regex }],
    });
    filter.$or = [
      { receiptNumber: regex },
      { reference: regex },
      ...(matchingTenants.length > 0 ? [{ tenantId: { $in: matchingTenants.map((t) => t._id) } }] : []),
    ];
  }
  const payments = await PaymentModel.find(filter).sort({ paidAt: -1, createdAt: -1 });
  return viewPayments(payments);
}

export async function allocatePayment(ownerId: string, paymentId: string, input: AllocatePaymentInput) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const payment = await PaymentModel.findOne({
    _id: assertObjectId(paymentId, 'Payment not found'),
    ownerId: ownerObjectId,
  });
  if (!payment) {
    throw ApiError.notFound('Payment not found');
  }
  if (payment.reversedAt) {
    throw new ApiError(409, 'CONFLICT', 'Reversed payments cannot be allocated');
  }
  const allocated = await getActiveAllocationTotal(payment._id);
  const credit = Math.max(0, payment.amountPaisa - payment.refundedPaisa - allocated);
  if (credit <= 0) {
    throw new ApiError(400, 'INVALID_REQUEST', 'This payment has no unallocated credit');
  }

  let invoice;
  if (input.invoiceId) {
    invoice = await RentInvoiceModel.findOne({
      _id: assertObjectId(input.invoiceId, 'Invoice not found'),
      ownerId: ownerObjectId,
    });
    if (!invoice) {
      throw ApiError.notFound('Rent invoice not found');
    }
    if (invoice.tenancyId.toString() !== payment.tenancyId.toString()) {
      throw new ApiError(400, 'INVALID_REQUEST', 'Invoice does not belong to this payment tenant');
    }
  } else if (input.billingMonth) {
    const tenancy = await TenancyModel.findOne({
      _id: payment.tenancyId,
      ownerId: ownerObjectId,
    });
    if (!tenancy) {
      throw ApiError.notFound('Tenancy not found');
    }
    invoice = await ensureInvoiceForMonth(tenancy, input.billingMonth);
  } else {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Validation failed');
  }

  const outstanding = Math.max(0, invoice.expectedPaisa - invoice.paidPaisa);
  if (outstanding <= 0) {
    throw new ApiError(409, 'CONFLICT', 'Invoice is already fully paid');
  }
  const requested = input.amountPaisa ?? credit;
  if (requested > credit) {
    throw new ApiError(400, 'INVALID_REQUEST', 'Amount exceeds unallocated payment credit');
  }
  if (requested > outstanding) {
    throw new ApiError(400, 'INVALID_REQUEST', 'Amount exceeds the invoice outstanding balance');
  }
  const duplicate = await PaymentAllocationModel.exists({
    paymentId: payment._id,
    invoiceId: invoice._id,
    status: 'active',
  });
  if (duplicate) {
    throw new ApiError(409, 'CONFLICT', 'This payment already has an active allocation to that invoice');
  }

  await createAllocation(ownerObjectId, payment, invoice._id, requested);
  await logAudit(ownerObjectId, {
    action: 'payment_allocated',
    entityType: 'payment',
    entityId: payment._id.toString(),
    summary: `Allocated ${formatPkr(requested)} from ${payment.receiptNumber} to ${invoice.billingMonth}`,
    meta: { invoiceId: invoice._id.toString(), amountPaisa: requested },
  });
  return getPaymentById(ownerId, paymentId);
}

export async function removeAllocation(
  ownerId: string,
  paymentId: string,
  allocationId: string,
  input: DeallocateInput,
) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const payment = await PaymentModel.findOne({
    _id: assertObjectId(paymentId, 'Payment not found'),
    ownerId: ownerObjectId,
  });
  if (!payment) {
    throw ApiError.notFound('Payment not found');
  }
  const allocation = await PaymentAllocationModel.findOne({
    _id: assertObjectId(allocationId, 'Allocation not found'),
    paymentId: payment._id,
    ownerId: ownerObjectId,
  });
  if (!allocation) {
    throw ApiError.notFound('Payment allocation not found');
  }
  if (allocation.status !== 'active') {
    throw new ApiError(409, 'CONFLICT', 'This allocation has already been reversed');
  }
  allocation.status = 'reversed';
  allocation.reversedAt = new Date();
  allocation.reason = input.reason;
  await allocation.save();
  await recalculateInvoicePaid(allocation.invoiceId);

  payment.history.push({
    action: 'deallocation',
    reason: input.reason,
    before: { invoiceId: allocation.invoiceId.toString(), amountPaisa: allocation.amountPaisa },
    after: { status: 'reversed' },
    at: new Date(),
  });
  await payment.save();

  await logAudit(ownerObjectId, {
    action: 'payment_deallocated',
    entityType: 'payment',
    entityId: payment._id.toString(),
    summary: `Allocation of ${formatPkr(allocation.amountPaisa)} removed with reason: ${input.reason}`,
    meta: { allocationId: allocation._id.toString() },
  });
  return getPaymentById(ownerId, paymentId);
}

export async function reversePayment(ownerId: string, paymentId: string, input: ReversePaymentInput) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const payment = await PaymentModel.findOne({
    _id: assertObjectId(paymentId, 'Payment not found'),
    ownerId: ownerObjectId,
  });
  if (!payment) {
    throw ApiError.notFound('Payment not found');
  }
  if (payment.reversedAt) {
    throw new ApiError(409, 'CONFLICT', 'Payment has already been reversed');
  }
  const activeAllocations = await PaymentAllocationModel.find({
    paymentId: payment._id,
    status: 'active',
  });
  const now = new Date();
  for (const allocation of activeAllocations) {
    allocation.status = 'reversed';
    allocation.reversedAt = now;
    allocation.reason = `Payment reversed: ${input.reason}`;
    await allocation.save();
    await recalculateInvoicePaid(allocation.invoiceId);
  }
  const beforeAllocations = activeAllocations.map((allocation) => ({
    invoiceId: allocation.invoiceId.toString(),
    amountPaisa: allocation.amountPaisa,
  }));
  payment.reversedAt = now;
  payment.reversalReason = input.reason;
  payment.history.push({
    action: 'reversed',
    reason: input.reason,
    before: { status: 'active', allocations: beforeAllocations },
    after: { status: 'reversed', refundedPaisa: payment.refundedPaisa },
    at: now,
  });
  await payment.save();

  await logAudit(ownerObjectId, {
    action: 'payment_reversed',
    entityType: 'payment',
    entityId: payment._id.toString(),
    summary: `Payment ${payment.receiptNumber} reversed with reason: ${input.reason}`,
    meta: { releasedAllocations: beforeAllocations },
  });
  return getPaymentById(ownerId, paymentId);
}

export async function refundPayment(ownerId: string, paymentId: string, input: RefundPaymentInput) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const payment = await PaymentModel.findOne({
    _id: assertObjectId(paymentId, 'Payment not found'),
    ownerId: ownerObjectId,
  });
  if (!payment) {
    throw ApiError.notFound('Payment not found');
  }
  if (payment.reversedAt) {
    throw new ApiError(409, 'CONFLICT', 'Reversed payments cannot be refunded');
  }
  const allocated = await getActiveAllocationTotal(payment._id);
  const unallocated = Math.max(0, payment.amountPaisa - payment.refundedPaisa - allocated);
  if (input.amountPaisa > unallocated) {
    throw new ApiError(
      400,
      'INVALID_REQUEST',
      'Refund exceeds unallocated payment credit. Remove an allocation first.',
    );
  }
  const beforeRefunded = payment.refundedPaisa;
  const refundDate = dateOnlyToUtc(input.date ?? todayKarachi());
  payment.refundedPaisa += input.amountPaisa;
  payment.refunds.push({
    amountPaisa: input.amountPaisa,
    reason: input.reason,
    date: refundDate,
    createdAt: new Date(),
  });
  payment.history.push({
    action: 'refunded',
    reason: input.reason,
    before: { refundedPaisa: beforeRefunded },
    after: { refundedPaisa: payment.refundedPaisa },
    at: new Date(),
  });
  await payment.save();

  await logAudit(ownerObjectId, {
    action: 'payment_refunded',
    entityType: 'payment',
    entityId: payment._id.toString(),
    summary: `Refund of ${formatPkr(input.amountPaisa)} recorded for ${payment.receiptNumber}: ${input.reason}`,
  });
  return getPaymentById(ownerId, paymentId);
}

export async function correctPayment(ownerId: string, paymentId: string, input: CorrectPaymentInput) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const payment = await PaymentModel.findOne({
    _id: assertObjectId(paymentId, 'Payment not found'),
    ownerId: ownerObjectId,
  });
  if (!payment) {
    throw ApiError.notFound('Payment not found');
  }
  if (payment.reversedAt) {
    throw new ApiError(409, 'CONFLICT', 'Reversed payments cannot be edited');
  }
  const allocated = await getActiveAllocationTotal(payment._id);
  const newAmount = input.amountPaisa ?? payment.amountPaisa;
  if (newAmount < allocated + payment.refundedPaisa) {
    throw new ApiError(
      400,
      'INVALID_REQUEST',
      'Corrected amount cannot be less than the amount already allocated or refunded',
    );
  }
  const before = {
    amountPaisa: payment.amountPaisa,
    paidAt: utcToDateOnly(payment.paidAt),
    method: payment.method,
    reference: payment.reference,
    notes: payment.notes,
  };
  if (input.amountPaisa !== undefined) payment.amountPaisa = input.amountPaisa;
  if (input.paidAt !== undefined) payment.paidAt = dateOnlyToUtc(input.paidAt);
  if (input.method !== undefined) payment.method = input.method;
  if (input.reference !== undefined) payment.reference = input.reference;
  if (input.notes !== undefined) payment.notes = input.notes;

  const after = {
    amountPaisa: payment.amountPaisa,
    paidAt: utcToDateOnly(payment.paidAt),
    method: payment.method,
    reference: payment.reference,
    notes: payment.notes,
  };
  payment.history.push({
    action: 'corrected',
    reason: input.reason,
    before,
    after,
    at: new Date(),
  });
  await payment.save();

  await logAudit(ownerObjectId, {
    action: 'payment_corrected',
    entityType: 'payment',
    entityId: payment._id.toString(),
    summary: `Payment ${payment.receiptNumber} corrected: ${input.reason}`,
    meta: { before, after },
  });
  return getPaymentById(ownerId, paymentId);
}

export type PaymentView = Awaited<ReturnType<typeof getPaymentById>>;
