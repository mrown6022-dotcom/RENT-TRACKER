import type { Types } from 'mongoose';
import { logAudit } from '../../utils/audit.js';
import { ApiError } from '../../utils/ApiError.js';
import {
  currentMonthKarachi,
  dueDateForMonth,
  isValidMonth,
  monthIntersectsRange,
  utcToDateOnly,
  yearMonths,
} from '../../utils/dates.js';
import { percentage } from '../../utils/money.js';
import { assertObjectId } from '../../utils/objectId.js';
import { PaymentAllocationModel } from '../payments/paymentAllocation.model.js';
import { PaymentModel } from '../payments/payment.model.js';
import { TenancyModel, type TenancyDocument } from '../tenancies/tenancy.model.js';
import { TenantModel } from '../tenants/tenant.model.js';
import { RentalUnitModel } from '../units/unit.model.js';
import { invoiceBalancePaisa, toInvoiceDto } from './rent.dto.js';
import { RentInvoiceModel, type RentInvoiceDocument } from './rentInvoice.model.js';
import type { AdjustInvoiceInput, CreateInvoiceInput, ListInvoicesQuery } from './rent.schema.js';

function isDuplicateKey(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: number }).code === 11_000
  );
}

export function isMonthEligibleForTenancy(
  tenancy: Pick<TenancyDocument, 'moveInDate' | 'moveOutDate'>,
  month: string,
): boolean {
  const startDate = utcToDateOnly(tenancy.moveInDate);
  const endDate = tenancy.moveOutDate ? utcToDateOnly(tenancy.moveOutDate) : null;
  return monthIntersectsRange(month, startDate, endDate);
}

export async function ensureInvoiceForMonth(
  tenancy: TenancyDocument,
  month: string,
  notes = '',
): Promise<RentInvoiceDocument> {
  if (!isMonthEligibleForTenancy(tenancy, month)) {
    throw new ApiError(400, 'INVALID_REQUEST', 'Billing month is outside the tenancy period');
  }
  const existing = await RentInvoiceModel.findOne({
    tenancyId: tenancy._id,
    billingMonth: month,
  });
  if (existing) {
    return existing;
  }
  try {
    const invoice = await RentInvoiceModel.findOneAndUpdate(
      { tenancyId: tenancy._id, billingMonth: month },
      {
        $setOnInsert: {
          ownerId: tenancy.ownerId,
          tenancyId: tenancy._id,
          tenantId: tenancy.tenantId,
          unitId: tenancy.unitId,
          billingMonth: month,
          expectedPaisa: tenancy.monthlyRentPaisa,
          paidPaisa: 0,
          dueDate: dueDateForMonth(month, tenancy.dueDay),
          notes,
        },
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
    );
    if (!invoice) {
      throw new ApiError(500, 'INTERNAL_ERROR', 'Failed to create rent invoice');
    }
    return invoice;
  } catch (error) {
    if (isDuplicateKey(error)) {
      const invoice = await RentInvoiceModel.findOne({
        tenancyId: tenancy._id,
        billingMonth: month,
      });
      if (invoice) {
        return invoice;
      }
    }
    throw error;
  }
}

/** Create missing invoices for every active tenancy for the month. Idempotent. */
export async function generateInvoicesForMonth(ownerId: string, month: string) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const before = await RentInvoiceModel.countDocuments({ ownerId: ownerObjectId, billingMonth: month });
  const tenancies = await TenancyModel.find({ ownerId: ownerObjectId, status: 'active' });
  let skipped = 0;
  for (const tenancy of tenancies) {
    if (!isMonthEligibleForTenancy(tenancy, month)) {
      skipped += 1;
      continue;
    }
    await ensureInvoiceForMonth(tenancy, month);
  }
  const after = await RentInvoiceModel.countDocuments({ ownerId: ownerObjectId, billingMonth: month });
  return {
    billingMonth: month,
    activeTenancies: tenancies.length,
    created: after - before,
    existing: after - (after - before),
    skipped,
  };
}

export async function createManualInvoice(ownerId: string, input: CreateInvoiceInput) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const tenancy = await TenancyModel.findOne({
    _id: assertObjectId(input.tenancyId, 'Tenancy not found'),
    ownerId: ownerObjectId,
  });
  if (!tenancy) {
    throw ApiError.notFound('Tenancy not found');
  }
  if (!isMonthEligibleForTenancy(tenancy, input.billingMonth)) {
    throw new ApiError(400, 'INVALID_REQUEST', 'Billing month is outside the tenancy period');
  }
  const existing = await RentInvoiceModel.findOne({
    tenancyId: tenancy._id,
    billingMonth: input.billingMonth,
  });
  if (existing) {
    throw new ApiError(409, 'CONFLICT', 'An invoice already exists for this tenancy and month');
  }
  let invoice;
  try {
    invoice = await RentInvoiceModel.create({
      ownerId: ownerObjectId,
      tenancyId: tenancy._id,
      tenantId: tenancy.tenantId,
      unitId: tenancy.unitId,
      billingMonth: input.billingMonth,
      expectedPaisa: tenancy.monthlyRentPaisa,
      paidPaisa: 0,
      dueDate: dueDateForMonth(input.billingMonth, tenancy.dueDay),
      notes: input.notes,
    });
  } catch (error) {
    if (isDuplicateKey(error)) {
      throw new ApiError(409, 'CONFLICT', 'An invoice already exists for this tenancy and month');
    }
    throw error;
  }
  await logAudit(ownerObjectId, {
    action: 'invoice_created',
    entityType: 'rentInvoice',
    entityId: invoice._id.toString(),
    summary: `Rent invoice created for ${input.billingMonth}`,
    meta: { tenancyId: tenancy._id.toString(), expectedPaisa: invoice.expectedPaisa },
  });
  return getInvoiceById(ownerId, invoice._id.toString());
}

async function enrichInvoices<T extends ReturnType<typeof toInvoiceDto>>(invoices: T[]) {
  const tenantIds = [...new Set(invoices.map((invoice) => invoice.tenantId))];
  const unitIds = [...new Set(invoices.map((invoice) => invoice.unitId))];
  const [tenants, units] = await Promise.all([
    TenantModel.find({ _id: { $in: tenantIds } }),
    RentalUnitModel.find({ _id: { $in: unitIds } }),
  ]);
  const tenantMap = new Map(tenants.map((tenant) => [tenant._id.toString(), tenant]));
  const unitMap = new Map(units.map((unit) => [unit._id.toString(), unit]));
  return invoices.map((invoice) => ({
    ...invoice,
    tenantName: tenantMap.get(invoice.tenantId)?.fullName ?? 'Unknown tenant',
    tenantPhone: tenantMap.get(invoice.tenantId)?.phone ?? '',
    unitName: unitMap.get(invoice.unitId)?.name ?? 'Unknown unit',
    unitNumber: unitMap.get(invoice.unitId)?.unitNumber ?? '',
  }));
}

function summarize(invoices: Array<ReturnType<typeof toInvoiceDto>>) {
  const expectedPaisa = invoices.reduce((sum, invoice) => sum + invoice.expectedPaisa, 0);
  const collectedPaisa = invoices.reduce((sum, invoice) => sum + invoice.paidPaisa, 0);
  const outstandingPaisa = invoices.reduce((sum, invoice) => sum + invoice.balancePaisa, 0);
  return {
    expectedPaisa,
    collectedPaisa,
    outstandingPaisa,
    collectionRate: percentage(collectedPaisa, expectedPaisa),
    count: invoices.length,
    paidCount: invoices.filter((invoice) => invoice.status === 'paid').length,
    partialCount: invoices.filter((invoice) => invoice.status === 'partial').length,
    pendingCount: invoices.filter((invoice) => invoice.status === 'pending').length,
    overdueCount: invoices.filter((invoice) => invoice.status === 'overdue').length,
  };
}

export async function listInvoices(ownerId: string, query: ListInvoicesQuery = {}) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  let months: string[];
  let scopeLabel: string;
  if (query.month) {
    if (!isValidMonth(query.month)) {
      throw new ApiError(400, 'INVALID_REQUEST', 'Invalid billing month');
    }
    months = [query.month];
    scopeLabel = query.month;
    if (query.month === currentMonthKarachi()) {
      await generateInvoicesForMonth(ownerId, query.month);
    }
  } else if (query.year) {
    months = yearMonths(Number(query.year));
    scopeLabel = query.year;
  } else {
    const current = currentMonthKarachi();
    await generateInvoicesForMonth(ownerId, current);
    months = [current];
    scopeLabel = current;
  }

  const filter: Record<string, unknown> = {
    ownerId: ownerObjectId,
    billingMonth: { $in: months },
  };
  if (query.tenancyId) {
    filter.tenancyId = assertObjectId(query.tenancyId, 'Tenancy not found');
  }
  if (query.unitId) {
    filter.unitId = assertObjectId(query.unitId, 'Unit not found');
  }
  if (query.tenantId) {
    filter.tenantId = assertObjectId(query.tenantId, 'Tenant not found');
  }

  const docs = await RentInvoiceModel.find(filter).sort({ billingMonth: 1, createdAt: 1 });
  let enriched = await enrichInvoices(docs.map((invoice) => toInvoiceDto(invoice)));
  if (query.status) {
    enriched = enriched.filter((invoice) => invoice.status === query.status);
  }

  return {
    scope: { month: query.month ?? (query.year ? undefined : months[0]), year: query.year, label: scopeLabel },
    months,
    invoices: enriched,
    totals: summarize(enriched),
  };
}

export async function getInvoiceById(ownerId: string, invoiceId: string) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const invoice = await RentInvoiceModel.findOne({
    _id: assertObjectId(invoiceId, 'Invoice not found'),
    ownerId: ownerObjectId,
  });
  if (!invoice) {
    throw ApiError.notFound('Rent invoice not found');
  }
  const [enriched] = await enrichInvoices([toInvoiceDto(invoice)]);
  if (!enriched) {
    throw ApiError.notFound('Rent invoice not found');
  }
  const allocations = await PaymentAllocationModel.find({
    ownerId: ownerObjectId,
    invoiceId: invoice._id,
    status: 'active',
  }).sort({ createdAt: 1 });
  const paymentIds = allocations.map((allocation) => allocation.paymentId);
  const payments = await PaymentModel.find({ _id: { $in: paymentIds }, ownerId: ownerObjectId });
  const paymentMap = new Map(payments.map((payment) => [payment._id.toString(), payment]));
  return {
    ...enriched,
    allocations: allocations.map((allocation) => {
      const payment = paymentMap.get(allocation.paymentId.toString());
      return {
        id: allocation._id.toString(),
        paymentId: allocation.paymentId.toString(),
        receiptNumber: payment?.receiptNumber ?? '',
        amountPaisa: allocation.amountPaisa,
        method: payment?.method ?? 'other',
        paidAt: payment?.paidAt ?? allocation.createdAt,
      };
    }),
  };
}

export async function adjustInvoice(ownerId: string, invoiceId: string, input: AdjustInvoiceInput) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const invoice = await RentInvoiceModel.findOne({
    _id: assertObjectId(invoiceId, 'Invoice not found'),
    ownerId: ownerObjectId,
  });
  if (!invoice) {
    throw ApiError.notFound('Rent invoice not found');
  }
  if (input.expectedPaisa < invoice.paidPaisa) {
    throw new ApiError(
      400,
      'INVALID_REQUEST',
      'Expected rent cannot be lower than rent already collected for this month',
    );
  }
  const previousExpected = invoice.expectedPaisa;
  invoice.expectedPaisa = input.expectedPaisa;
  invoice.adjustmentReason = input.reason;
  await invoice.save();

  await logAudit(ownerObjectId, {
    action: 'invoice_adjusted',
    entityType: 'rentInvoice',
    entityId: invoice._id.toString(),
    summary: `Rent for ${invoice.billingMonth} adjusted with reason: ${input.reason}`,
    meta: { previousExpected, newExpected: input.expectedPaisa },
  });
  return getInvoiceById(ownerId, invoiceId);
}

/** Recompute cached paid amount from active allocations. */
export async function recalculateInvoicePaid(invoiceId: string | Types.ObjectId): Promise<void> {
  const invoiceObjectId =
    typeof invoiceId === 'string' ? assertObjectId(invoiceId, 'Invoice not found') : invoiceId;
  const result = await PaymentAllocationModel.aggregate<{ total: number }>([
    { $match: { invoiceId: invoiceObjectId, status: 'active' } },
    { $group: { _id: null, total: { $sum: '$amountPaisa' } } },
  ]);
  await RentInvoiceModel.updateOne(
    { _id: invoiceObjectId },
    { $set: { paidPaisa: result[0]?.total ?? 0, updatedAt: new Date() } },
  );
}

export async function getCurrentMonthInvoiceTotals(ownerId: string, month: string) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const docs = await RentInvoiceModel.find({ ownerId: ownerObjectId, billingMonth: month });
  const invoices = docs.map((invoice) => toInvoiceDto(invoice));
  return { invoices, totals: summarize(invoices) };
}

export { invoiceBalancePaisa };
