import { ApiError } from '../../utils/ApiError.js';
import { assertObjectId } from '../../utils/objectId.js';
import { logAudit } from '../../utils/audit.js';
import { AdvanceCreditModel, type AdvanceCreditDocument } from './advanceCredit.model.js';

function toAdvanceDto(credit: AdvanceCreditDocument) {
  return {
    id: credit._id.toString(),
    tenancyId: credit.tenancyId.toString(),
    tenantId: credit.tenantId.toString(),
    unitId: credit.unitId.toString(),
    balancePaisa: credit.balancePaisa,
    history: credit.history.map((h) => ({
      id: h._id!.toString(),
      type: h.type,
      amountPaisa: h.amountPaisa,
      description: h.description,
      relatedPaymentId: h.relatedPaymentId?.toString() ?? null,
      relatedInvoiceId: h.relatedInvoiceId?.toString() ?? null,
      billingMonth: h.billingMonth,
      createdAt: h.createdAt,
    })),
    createdAt: credit.createdAt,
    updatedAt: credit.updatedAt,
  };
}

export type AdvanceCreditDto = ReturnType<typeof toAdvanceDto>;

export async function listAdvances(ownerId: string, query: { tenancyId?: string; tenantId?: string; limit?: number; page?: number } = {}) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const filter: Record<string, unknown> = { ownerId: ownerObjectId };
  if (query.tenancyId) filter.tenancyId = assertObjectId(query.tenancyId, 'Tenancy not found');
  if (query.tenantId) filter.tenantId = assertObjectId(query.tenantId, 'Tenant not found');
  const limit = query.limit ?? 50;
  const page = query.page ?? 1;
  const [items, total] = await Promise.all([
    AdvanceCreditModel.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit),
    AdvanceCreditModel.countDocuments(filter),
  ]);
  return {
    items: items.map(toAdvanceDto),
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export async function getAdvanceByTenancy(ownerId: string, tenancyId: string) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const tenancyObjectId = assertObjectId(tenancyId, 'Tenancy not found');
  const credit = await AdvanceCreditModel.findOne({ ownerId: ownerObjectId, tenancyId: tenancyObjectId });
  if (!credit) {
    // Return empty credit with zero balance
    return {
      id: '',
      tenancyId,
      tenantId: '',
      unitId: '',
      balancePaisa: 0,
      history: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }
  return toAdvanceDto(credit);
}

export async function adjustAdvance(ownerId: string, tenancyId: string, input: { amountPaisa: number; type: 'credit' | 'debit'; description: string; billingMonth?: string }) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const tenancyObjectId = assertObjectId(tenancyId, 'Tenancy not found');

  let credit = await AdvanceCreditModel.findOne({ ownerId: ownerObjectId, tenancyId: tenancyObjectId });
  if (!credit) {
    const tenancy = await (await import('../tenancies/tenancy.model.js')).TenancyModel.findById(tenancyObjectId).select('tenantId unitId ownerId');
    if (!tenancy) throw ApiError.notFound('Tenancy not found');
    credit = await AdvanceCreditModel.create({
      ownerId: ownerObjectId,
      tenancyId: tenancyObjectId,
      tenantId: tenancy.tenantId,
      unitId: tenancy.unitId,
      balancePaisa: 0,
      history: [],
    });
  }

  const amount = Math.abs(input.amountPaisa);
  if (input.type === 'credit') {
    credit.balancePaisa += amount;
  } else {
    if (credit.balancePaisa < amount) {
      throw new ApiError(400, 'INVALID_REQUEST', 'Insufficient advance balance for debit');
    }
    credit.balancePaisa -= amount;
  }

  credit.history.push({
    type: input.type,
    amountPaisa: amount,
    description: input.description,
    billingMonth: input.billingMonth,
  });
  await credit.save();

  await logAudit(ownerObjectId, {
    action: 'advance_adjusted',
    entityType: 'advanceCredit',
    entityId: credit._id.toString(),
    summary: `Advance ${input.type}: ${amount}`,
    meta: { type: input.type, amountPaisa: amount, description: input.description },
  });

  return toAdvanceDto(credit);
}