import type { Types } from 'mongoose';
import { ApiError } from '../../utils/ApiError.js';
import { logAudit } from '../../utils/audit.js';
import {
  addMonthsToDateOnly,
  dateOnlyToUtc,
  isValidDateOnly,
  nextOccurrenceOnOrAfter,
  todayKarachi,
  utcToDateOnly,
} from '../../utils/dates.js';
import { isDuplicateKeyError } from '../../utils/mongoErrors.js';
import { assertObjectId } from '../../utils/objectId.js';
import { createNotification } from '../notifications/notification.service.js';
import { TenancyModel, type TenancyDocument } from '../tenancies/tenancy.model.js';
import { TenantModel } from '../tenants/tenant.model.js';
import { RentalUnitModel } from '../units/unit.model.js';
import { RentHistoryModel } from './rentHistory.model.js';
import {
  RentIncreasePolicyModel,
  type ApprovalMode,
  type IncreaseFrequency,
  type IncreaseType,
  type RentIncreasePolicyDocument,
} from './rentIncreasePolicy.model.js';
import type {
  ApplyIncreaseInput,
  ManualAdjustmentInput,
  PreviewQuery,
  UpsertPolicyInput,
} from './increase.schema.js';

const FREQUENCY_MONTHS: Record<Exclude<IncreaseFrequency, 'custom'>, number> = {
  monthly: 1,
  quarterly: 3,
  semi_annual: 6,
  yearly: 12,
};

export function intervalMonthsFor(
  frequency: IncreaseFrequency,
  customIntervalMonths: number | null | undefined,
): number {
  if (frequency === 'custom') {
    return customIntervalMonths && customIntervalMonths > 0 ? customIntervalMonths : 12;
  }
  return FREQUENCY_MONTHS[frequency];
}

/** Computes the increased rent. Percentage values use basis-point precision to avoid float drift. */
export function computeIncreasedRent(
  currentRentPaisa: number,
  increaseType: IncreaseType,
  increaseValue: number,
): number {
  if (increaseType === 'percentage') {
    const basisPoints = Math.round(increaseValue * 100);
    return Math.max(1, Math.round((currentRentPaisa * (10_000 + basisPoints)) / 10_000));
  }
  return Math.max(1, currentRentPaisa + Math.round(increaseValue));
}

export interface PreviewScheduleEntry {
  effectiveDate: string;
  previousRentPaisa: number;
  newRentPaisa: number;
  increasePaisa: number;
}

export interface RentIncreasePreviewInput {
  currentRentPaisa: number;
  increaseType: IncreaseType;
  increaseValue: number;
  frequency: IncreaseFrequency;
  customIntervalMonths?: number | null;
  startDate: string;
  approvalMode: ApprovalMode;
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
  schedule: PreviewScheduleEntry[];
}

export function buildPreview(input: RentIncreasePreviewInput): RentIncreasePreview {
  const intervalMonths = intervalMonthsFor(input.frequency, input.customIntervalMonths);
  const anchorDay = Number(input.startDate.slice(8, 10));
  const schedule: PreviewScheduleEntry[] = [];
  let rent = input.currentRentPaisa;
  let date = input.startDate;
  for (let index = 0; index < 4; index += 1) {
    const newRentPaisa = computeIncreasedRent(rent, input.increaseType, input.increaseValue);
    schedule.push({
      effectiveDate: date,
      previousRentPaisa: rent,
      newRentPaisa,
      increasePaisa: newRentPaisa - rent,
    });
    rent = newRentPaisa;
    date = addMonthsToDateOnly(date, intervalMonths, anchorDay);
  }
  const first = schedule[0] as PreviewScheduleEntry;
  return {
    currentRentPaisa: input.currentRentPaisa,
    newRentPaisa: first.newRentPaisa,
    increasePaisa: first.increasePaisa,
    increasePercent:
      input.currentRentPaisa > 0
        ? Math.round((first.increasePaisa / input.currentRentPaisa) * 1000) / 10
        : 0,
    effectiveDate: first.effectiveDate,
    frequency: input.frequency,
    intervalMonths,
    approvalMode: input.approvalMode,
    schedule,
  };
}

function validateValueForType(
  increaseType: IncreaseType,
  increaseValue: number,
): void {
  if (!Number.isFinite(increaseValue) || increaseValue <= 0) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Validation failed', {
      increaseValue: ['Increase value must be greater than zero'],
    });
  }
  if (increaseType === 'percentage') {
    const scaled = increaseValue * 100;
    if (increaseValue > 1000) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Validation failed', {
        increaseValue: ['Percentage cannot exceed 1000%'],
      });
    }
    if (Math.abs(scaled - Math.round(scaled)) > 1e-6) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Validation failed', {
        increaseValue: ['Percentage can have at most 2 decimal places'],
      });
    }
  } else if (!Number.isInteger(increaseValue)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Validation failed', {
      increaseValue: ['Fixed increase must be a whole amount in paisa'],
    });
  }
}

interface EnrichedContext {
  tenancy?: TenancyDocument;
  tenantName: string;
  tenantPhone: string;
  unitName: string;
  unitNumber: string;
}

async function loadContexts(
  ownerObjectId: Types.ObjectId,
  policies: RentIncreasePolicyDocument[],
): Promise<Map<string, EnrichedContext>> {
  const tenancyIds = [...new Set(policies.map((policy) => policy.tenancyId.toString()))];
  const tenancies = await TenancyModel.find({
    _id: { $in: tenancyIds },
    ownerId: ownerObjectId,
  });
  const tenantIds = [...new Set(tenancies.map((tenancy) => tenancy.tenantId.toString()))];
  const unitIds = [...new Set(tenancies.map((tenancy) => tenancy.unitId.toString()))];
  const [tenants, units] = await Promise.all([
    TenantModel.find({ _id: { $in: tenantIds }, ownerId: ownerObjectId }),
    RentalUnitModel.find({ _id: { $in: unitIds }, ownerId: ownerObjectId }),
  ]);
  const tenantMap = new Map(tenants.map((tenant) => [tenant._id.toString(), tenant]));
  const unitMap = new Map(units.map((unit) => [unit._id.toString(), unit]));
  const tenancyMap = new Map(tenancies.map((tenancy) => [tenancy._id.toString(), tenancy]));
  const result = new Map<string, EnrichedContext>();
  for (const policy of policies) {
    const tenancy = tenancyMap.get(policy.tenancyId.toString());
    const tenant = tenancy ? tenantMap.get(tenancy.tenantId.toString()) : undefined;
    const unit = tenancy ? unitMap.get(tenancy.unitId.toString()) : undefined;
    result.set(policy._id.toString(), {
      tenancy,
      tenantName: tenant?.fullName ?? 'Unknown tenant',
      tenantPhone: tenant?.phone ?? '',
      unitName: unit?.name ?? 'Unknown unit',
      unitNumber: unit?.unitNumber ?? '',
    });
  }
  return result;
}

function toPolicyView(
  policy: RentIncreasePolicyDocument,
  context: EnrichedContext,
  today: string,
) {
  const next = policy.nextEffectiveDate ? utcToDateOnly(policy.nextEffectiveDate) : null;
  const startDate = utcToDateOnly(policy.startDate);
  const intervalMonths = intervalMonthsFor(policy.frequency, policy.customIntervalMonths ?? null);
  const tenancyActive = context.tenancy?.status === 'active';
  const currentRentPaisa = context.tenancy?.monthlyRentPaisa ?? 0;
  const due = Boolean(policy.enabled && tenancyActive && next && next <= today);
  const preview = buildPreview({
    currentRentPaisa,
    increaseType: policy.increaseType,
    increaseValue: policy.increaseValue,
    frequency: policy.frequency,
    customIntervalMonths: policy.customIntervalMonths ?? null,
    startDate: next ?? startDate,
    approvalMode: policy.approvalMode,
  });
  let status: 'disabled' | 'ended' | 'due' | 'scheduled';
  if (!tenancyActive) {
    status = 'ended';
  } else if (!policy.enabled) {
    status = 'disabled';
  } else if (due) {
    status = 'due';
  } else {
    status = 'scheduled';
  }
  return {
    id: policy._id.toString(),
    tenancyId: policy.tenancyId.toString(),
    tenantId: policy.tenantId.toString(),
    unitId: policy.unitId.toString(),
    tenantName: context.tenantName,
    tenantPhone: context.tenantPhone,
    unitName: context.unitName,
    unitNumber: context.unitNumber,
    tenancyStatus: context.tenancy?.status ?? 'ended',
    enabled: policy.enabled,
    increaseType: policy.increaseType,
    increaseValue: policy.increaseValue,
    frequency: policy.frequency,
    customIntervalMonths: policy.customIntervalMonths ?? null,
    intervalMonths,
    startDate,
    approvalMode: policy.approvalMode,
    reminderEnabled: policy.reminderEnabled,
    nextEffectiveDate: next,
    lastAppliedEffectiveDate: policy.lastAppliedEffectiveDate
      ? utcToDateOnly(policy.lastAppliedEffectiveDate)
      : null,
    appliedCount: policy.appliedCount,
    currentRentPaisa,
    status,
    due,
    preview,
    createdAt: policy.createdAt,
    updatedAt: policy.updatedAt,
  };
}

export type RentIncreasePolicyView = ReturnType<typeof toPolicyView>;

export async function getPolicyView(
  ownerId: string,
  policy: RentIncreasePolicyDocument,
): Promise<RentIncreasePolicyView> {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const contexts = await loadContexts(ownerObjectId, [policy]);
  const context = contexts.get(policy._id.toString()) ?? {
    tenantName: 'Unknown tenant',
    tenantPhone: '',
    unitName: 'Unknown unit',
    unitNumber: '',
  };
  return toPolicyView(policy, context, todayKarachi());
}

async function getPolicyViewForTenancy(
  ownerId: string,
  tenancyId: string,
): Promise<RentIncreasePolicyView> {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const policy = await RentIncreasePolicyModel.findOne({
    ownerId: ownerObjectId,
    tenancyId: assertObjectId(tenancyId, 'Tenancy not found'),
  });
  if (!policy) {
    throw ApiError.notFound('No rent increase policy for this tenancy');
  }
  return getPolicyView(ownerId, policy);
}

export async function listPolicies(ownerId: string): Promise<RentIncreasePolicyView[]> {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const policies = await RentIncreasePolicyModel.find({ ownerId: ownerObjectId }).sort({
    createdAt: -1,
  });
  const contexts = await loadContexts(ownerObjectId, policies);
  const today = todayKarachi();
  return policies.map((policy) =>
    toPolicyView(
      policy,
      contexts.get(policy._id.toString()) ?? {
        tenantName: 'Unknown tenant',
        tenantPhone: '',
        unitName: 'Unknown unit',
        unitNumber: '',
      },
      today,
    ),
  );
}

async function requireActiveTenancy(ownerObjectId: Types.ObjectId, tenancyId: string) {
  const tenancy = await TenancyModel.findOne({
    _id: assertObjectId(tenancyId, 'Tenancy not found'),
    ownerId: ownerObjectId,
  });
  if (!tenancy) {
    throw ApiError.notFound('Tenancy not found');
  }
  return tenancy;
}

export async function upsertPolicy(
  ownerId: string,
  tenancyId: string,
  input: UpsertPolicyInput,
): Promise<RentIncreasePolicyView> {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const tenancy = await requireActiveTenancy(ownerObjectId, tenancyId);
  if (tenancy.status !== 'active') {
    throw new ApiError(409, 'CONFLICT', 'Only active tenancies can have a rent increase policy');
  }
  if (input.frequency === 'custom' && !input.customIntervalMonths) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Validation failed', {
      customIntervalMonths: ['Custom frequency requires customIntervalMonths'],
    });
  }
  validateValueForType(input.increaseType, input.increaseValue);

  const today = todayKarachi();
  const moveIn = utcToDateOnly(tenancy.moveInDate);
  if (input.startDate < moveIn) {
    throw new ApiError(400, 'INVALID_REQUEST', 'Start date cannot be before the tenancy move-in date');
  }
  const intervalMonths = intervalMonthsFor(input.frequency, input.customIntervalMonths ?? null);
  const customIntervalMonths =
    input.frequency === 'custom' ? (input.customIntervalMonths ?? null) : null;

  let policy = await RentIncreasePolicyModel.findOne({
    ownerId: ownerObjectId,
    tenancyId: tenancy._id,
  });
  const isNew = !policy;

  if (!policy) {
    if (input.startDate < today) {
      throw new ApiError(400, 'INVALID_REQUEST', 'Start date cannot be in the past');
    }
    try {
      policy = await RentIncreasePolicyModel.create({
        ownerId: ownerObjectId,
        tenancyId: tenancy._id,
        tenantId: tenancy.tenantId,
        unitId: tenancy.unitId,
        enabled: input.enabled,
        increaseType: input.increaseType,
        increaseValue: input.increaseValue,
        frequency: input.frequency,
        customIntervalMonths,
        startDate: dateOnlyToUtc(input.startDate),
        approvalMode: input.approvalMode,
        reminderEnabled: input.reminderEnabled,
        nextEffectiveDate: dateOnlyToUtc(input.startDate),
        lastAppliedEffectiveDate: null,
        appliedCount: 0,
      });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ApiError(
          409,
          'CONFLICT',
          'A rent increase policy already exists for this tenancy. Reload and try again.',
        );
      }
      throw error;
    }
  } else {
    const scheduleChanged =
      utcToDateOnly(policy.startDate) !== input.startDate ||
      policy.frequency !== input.frequency ||
      (policy.customIntervalMonths ?? null) !== customIntervalMonths;

    if (policy.appliedCount === 0) {
      if (input.startDate < today) {
        throw new ApiError(400, 'INVALID_REQUEST', 'Start date cannot be in the past');
      }
      policy.nextEffectiveDate = dateOnlyToUtc(input.startDate);
    } else if (scheduleChanged || !policy.nextEffectiveDate) {
      const nextDate = nextOccurrenceOnOrAfter(input.startDate, intervalMonths, today);
      policy.nextEffectiveDate = dateOnlyToUtc(nextDate);
    }

    policy.enabled = input.enabled;
    policy.increaseType = input.increaseType;
    policy.increaseValue = input.increaseValue;
    policy.frequency = input.frequency;
    policy.customIntervalMonths = customIntervalMonths;
    policy.startDate = dateOnlyToUtc(input.startDate);
    policy.approvalMode = input.approvalMode;
    policy.reminderEnabled = input.reminderEnabled;
    await policy.save();
  }

  await logAudit(ownerObjectId, {
    action: isNew ? 'rent_increase_policy_created' : 'rent_increase_policy_updated',
    entityType: 'rent_increase_policy',
    entityId: policy._id.toString(),
    summary: isNew
      ? `Rent increase policy created (${input.increaseType}, ${input.frequency})`
      : `Rent increase policy updated (${input.enabled ? 'enabled' : 'disabled'})`,
    meta: {
      tenancyId: tenancy._id.toString(),
      increaseType: input.increaseType,
      increaseValue: input.increaseValue,
      frequency: input.frequency,
      nextEffectiveDate: policy.nextEffectiveDate
        ? utcToDateOnly(policy.nextEffectiveDate)
        : null,
    },
  });

  return getPolicyView(ownerId, policy);
}

export async function deletePolicy(ownerId: string, tenancyId: string) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const policy = await RentIncreasePolicyModel.findOneAndDelete({
    ownerId: ownerObjectId,
    tenancyId: assertObjectId(tenancyId, 'Tenancy not found'),
  });
  if (!policy) {
    throw ApiError.notFound('No rent increase policy for this tenancy');
  }
  await logAudit(ownerObjectId, {
    action: 'rent_increase_policy_deleted',
    entityType: 'rent_increase_policy',
    entityId: policy._id.toString(),
    summary: 'Rent increase policy removed',
    meta: { tenancyId },
  });
  return { deleted: true };
}

export async function previewForTenancy(
  ownerId: string,
  query: PreviewQuery,
): Promise<{
  tenancyId: string;
  tenantName: string;
  unitName: string;
  unitNumber: string;
  currentRentPaisa: number;
  preview: RentIncreasePreview;
}> {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const tenancy = await requireActiveTenancy(ownerObjectId, query.tenancyId);
  const policy = await RentIncreasePolicyModel.findOne({
    ownerId: ownerObjectId,
    tenancyId: tenancy._id,
  });
  const [tenant, unit] = await Promise.all([
    TenantModel.findOne({ _id: tenancy.tenantId, ownerId: ownerObjectId }),
    RentalUnitModel.findOne({ _id: tenancy.unitId, ownerId: ownerObjectId }),
  ]);

  const increaseType: IncreaseType = query.increaseType ?? policy?.increaseType ?? 'percentage';
  const increaseValue =
    query.increaseValue !== undefined
      ? Number(query.increaseValue)
      : (policy?.increaseValue ?? 10);
  validateValueForType(increaseType, increaseValue);
  const frequency: IncreaseFrequency = query.frequency ?? policy?.frequency ?? 'yearly';
  const customIntervalMonths =
    query.customIntervalMonths !== undefined
      ? Number(query.customIntervalMonths)
      : (policy?.customIntervalMonths ?? null);
  if (frequency === 'custom' && (!customIntervalMonths || customIntervalMonths < 1)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Validation failed', {
      customIntervalMonths: ['Custom frequency requires customIntervalMonths'],
    });
  }
  const approvalMode: ApprovalMode = query.approvalMode ?? policy?.approvalMode ?? 'automatic';
  const today = todayKarachi();

  let startDate: string;
  if (query.startDate) {
    startDate = query.startDate;
  } else if (policy) {
    if (policy.appliedCount > 0 && policy.nextEffectiveDate) {
      startDate = utcToDateOnly(policy.nextEffectiveDate);
      if (startDate < today && !query.startDate) {
        // Keep a due increase visible on the preview.
        startDate = utcToDateOnly(policy.nextEffectiveDate);
      }
    } else {
      startDate = utcToDateOnly(policy.startDate);
    }
  } else {
    startDate = today;
  }
  if (!isValidDateOnly(startDate)) {
    throw new ApiError(400, 'INVALID_REQUEST', 'Invalid start date');
  }

  const preview = buildPreview({
    currentRentPaisa: tenancy.monthlyRentPaisa,
    increaseType,
    increaseValue,
    frequency,
    customIntervalMonths,
    startDate,
    approvalMode,
  });

  return {
    tenancyId: tenancy._id.toString(),
    tenantName: tenant?.fullName ?? 'Unknown tenant',
    unitName: unit?.name ?? 'Unknown unit',
    unitNumber: unit?.unitNumber ?? '',
    currentRentPaisa: tenancy.monthlyRentPaisa,
    preview,
  };
}

export async function applyIncrease(ownerId: string, tenancyId: string, input: ApplyIncreaseInput) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const today = todayKarachi();
  const now = new Date();
  const tenancy = await requireActiveTenancy(ownerObjectId, tenancyId);
  if (tenancy.status !== 'active') {
    throw new ApiError(409, 'CONFLICT', 'Cannot apply an increase to an ended tenancy');
  }
  const policy = await RentIncreasePolicyModel.findOne({
    ownerId: ownerObjectId,
    tenancyId: tenancy._id,
  });
  if (!policy) {
    throw ApiError.notFound('No rent increase policy for this tenancy');
  }
  if (!policy.enabled) {
    throw new ApiError(409, 'INCREASE_DISABLED', 'This rent increase policy is disabled');
  }
  if (!policy.nextEffectiveDate) {
    throw new ApiError(409, 'INCREASE_NOT_SCHEDULED', 'No increase is scheduled for this policy');
  }
  const effectiveDate = utcToDateOnly(policy.nextEffectiveDate);
  if (effectiveDate > today) {
    throw new ApiError(
      409,
      'INCREASE_NOT_DUE',
      `The next increase is scheduled for ${effectiveDate}`,
    );
  }

  const previousRentPaisa = tenancy.monthlyRentPaisa;
  const newRentPaisa =
    input.newRentPaisa ?? computeIncreasedRent(previousRentPaisa, policy.increaseType, policy.increaseValue);
  if (newRentPaisa === previousRentPaisa) {
    throw new ApiError(400, 'INVALID_REQUEST', 'The new rent must differ from the current rent');
  }

  const intervalMonths = intervalMonthsFor(policy.frequency, policy.customIntervalMonths ?? null);
  const anchorDay = Number(utcToDateOnly(policy.startDate).slice(8, 10));
  const nextDate = addMonthsToDateOnly(effectiveDate, intervalMonths, anchorDay);
  const expectedNext = policy.nextEffectiveDate;
  const expectedAppliedCount = policy.appliedCount;

  // Atomic guard: only one caller can advance this policy occurrence.
  const advanced = await RentIncreasePolicyModel.findOneAndUpdate(
    {
      _id: policy._id,
      ownerId: ownerObjectId,
      enabled: true,
      appliedCount: expectedAppliedCount,
      nextEffectiveDate: expectedNext,
    },
    {
      $set: {
        lastAppliedEffectiveDate: expectedNext,
        nextEffectiveDate: dateOnlyToUtc(nextDate),
      },
      $inc: { appliedCount: 1 },
    },
    { returnDocument: 'after' },
  );
  if (!advanced) {
    throw new ApiError(
      409,
      'INCREASE_ALREADY_APPLIED',
      'This increase was already applied or the policy changed. Refresh and try again.',
    );
  }

  const note =
    input.note && input.note.trim().length > 0
      ? input.note.trim()
      : input.newRentPaisa
        ? 'Rent increase applied with manual override'
        : 'Scheduled rent increase applied';

  try {
    tenancy.monthlyRentPaisa = newRentPaisa;
    await tenancy.save();
    await RentalUnitModel.updateOne(
      { _id: tenancy.unitId, ownerId: ownerObjectId },
      { $set: { monthlyRentPaisa: newRentPaisa } },
    );
    await RentHistoryModel.create({
      ownerId: ownerObjectId,
      tenancyId: tenancy._id,
      previousRentPaisa,
      newRentPaisa,
      effectiveDate: expectedNext,
      reason: 'increase',
      note,
    });
  } catch (error) {
    // Roll the policy back so the increase can be retried.
    await RentIncreasePolicyModel.updateOne(
      { _id: policy._id, ownerId: ownerObjectId },
      {
        $set: {
          lastAppliedEffectiveDate: policy.lastAppliedEffectiveDate ?? null,
          nextEffectiveDate: expectedNext,
        },
        $inc: { appliedCount: -1 },
      },
    ).catch(() => undefined);
    throw error;
  }

  await logAudit(ownerObjectId, {
    action: 'rent_increase_applied',
    entityType: 'tenancy',
    entityId: tenancy._id.toString(),
    summary: `Rent increased from ${(previousRentPaisa / 100).toLocaleString('en-PK')} to ${(newRentPaisa / 100).toLocaleString('en-PK')} PKR effective ${effectiveDate}`,
    meta: {
      policyId: policy._id.toString(),
      previousRentPaisa,
      newRentPaisa,
      effectiveDate,
      nextEffectiveDate: nextDate,
      override: Boolean(input.newRentPaisa),
    },
  });

  await createNotification(ownerObjectId, {
    type: 'rent_increase',
    title: 'Rent increase applied',
    message: `Rent increased from Rs ${(previousRentPaisa / 100).toLocaleString('en-PK')} to Rs ${(newRentPaisa / 100).toLocaleString('en-PK')} effective ${effectiveDate}. Next increase: ${nextDate}.`,
    link: '/rent-increases',
  });

  const policyView = await getPolicyView(ownerId, advanced);
  return {
    applied: {
      tenancyId: tenancy._id.toString(),
      previousRentPaisa,
      newRentPaisa,
      effectiveDate,
      nextEffectiveDate: nextDate,
      note,
      appliedAt: now,
    },
    policy: policyView,
  };
}

/** Applies every due automatic increase for an owner (used by the daily scheduler and tests). */
export async function applyDueIncreases(
  ownerId: string | Types.ObjectId,
): Promise<{ applied: number; skipped: number }> {
  const ownerObjectId = assertObjectId(ownerId.toString(), 'Owner not found');
  const today = todayKarachi();
  const duePolicies = await RentIncreasePolicyModel.find({
    ownerId: ownerObjectId,
    enabled: true,
    approvalMode: 'automatic',
    nextEffectiveDate: { $ne: null, $lte: dateOnlyToUtc(today) },
  }).sort({ nextEffectiveDate: 1 });

  let applied = 0;
  let skipped = 0;
  for (const policy of duePolicies) {
    try {
      await applyIncrease(ownerId.toString(), policy.tenancyId.toString(), {
        note: 'Scheduled rent increase applied automatically',
      });
      applied += 1;
    } catch (error) {
      skipped += 1;
      if (!(error instanceof ApiError)) {
        console.error('[increases] Failed to apply scheduled increase', error);
      }
    }
  }
  return { applied, skipped };
}

export async function manualRentAdjustment(
  ownerId: string,
  tenancyId: string,
  input: ManualAdjustmentInput,
) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const tenancy = await requireActiveTenancy(ownerObjectId, tenancyId);
  if (tenancy.status !== 'active') {
    throw new ApiError(409, 'CONFLICT', 'Cannot adjust rent on an ended tenancy');
  }
  const today = todayKarachi();
  const effectiveDate = input.effectiveDate ?? today;
  const moveIn = utcToDateOnly(tenancy.moveInDate);
  if (effectiveDate < moveIn) {
    throw new ApiError(400, 'INVALID_REQUEST', 'Effective date cannot be before the move-in date');
  }
  const previousRentPaisa = tenancy.monthlyRentPaisa;
  if (input.newRentPaisa === previousRentPaisa) {
    throw new ApiError(400, 'INVALID_REQUEST', 'New rent is the same as the current rent');
  }

  tenancy.monthlyRentPaisa = input.newRentPaisa;
  await tenancy.save();
  await RentalUnitModel.updateOne(
    { _id: tenancy.unitId, ownerId: ownerObjectId },
    { $set: { monthlyRentPaisa: input.newRentPaisa } },
  );
  const history = await RentHistoryModel.create({
    ownerId: ownerObjectId,
    tenancyId: tenancy._id,
    previousRentPaisa,
    newRentPaisa: input.newRentPaisa,
    effectiveDate: dateOnlyToUtc(effectiveDate),
    reason: 'manual_adjustment',
    note: input.reason,
  });

  await logAudit(ownerObjectId, {
    action: 'rent_manually_adjusted',
    entityType: 'tenancy',
    entityId: tenancy._id.toString(),
    summary: `Rent manually adjusted from ${(previousRentPaisa / 100).toLocaleString('en-PK')} to ${(input.newRentPaisa / 100).toLocaleString('en-PK')} PKR`,
    meta: { previousRentPaisa, newRentPaisa: input.newRentPaisa, effectiveDate, reason: input.reason },
  });

  return {
    tenancyId: tenancy._id.toString(),
    previousRentPaisa,
    newRentPaisa: input.newRentPaisa,
    effectiveDate,
    reason: input.reason,
    historyId: history._id.toString(),
  };
}

export async function listRentHistory(
  ownerId: string,
  query: { tenancyId?: string; limit?: number } = {},
) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const filter: Record<string, unknown> = { ownerId: ownerObjectId };
  if (query.tenancyId) {
    filter.tenancyId = assertObjectId(query.tenancyId, 'Tenancy not found');
  }
  const limit = Math.min(Math.max(query.limit ?? 200, 1), 500);
  const history = await RentHistoryModel.find(filter)
    .sort({ effectiveDate: -1, createdAt: -1 })
    .limit(limit);
  const tenancyIds = [...new Set(history.map((entry) => entry.tenancyId.toString()))];
  const tenancies = await TenancyModel.find({
    _id: { $in: tenancyIds },
    ownerId: ownerObjectId,
  });
  const tenantIds = [...new Set(tenancies.map((tenancy) => tenancy.tenantId.toString()))];
  const unitIds = [...new Set(tenancies.map((tenancy) => tenancy.unitId.toString()))];
  const [tenants, units] = await Promise.all([
    TenantModel.find({ _id: { $in: tenantIds }, ownerId: ownerObjectId }),
    RentalUnitModel.find({ _id: { $in: unitIds }, ownerId: ownerObjectId }),
  ]);
  const tenantMap = new Map(tenants.map((tenant) => [tenant._id.toString(), tenant]));
  const unitMap = new Map(units.map((unit) => [unit._id.toString(), unit]));
  const tenancyMap = new Map(tenancies.map((tenancy) => [tenancy._id.toString(), tenancy]));

  return history.map((entry) => {
    const tenancy = tenancyMap.get(entry.tenancyId.toString());
    const tenant = tenancy ? tenantMap.get(tenancy.tenantId.toString()) : undefined;
    const unit = tenancy ? unitMap.get(tenancy.unitId.toString()) : undefined;
    return {
      id: entry._id.toString(),
      tenancyId: entry.tenancyId.toString(),
      tenantName: tenant?.fullName ?? 'Unknown tenant',
      unitName: unit?.name ?? 'Unknown unit',
      unitNumber: unit?.unitNumber ?? '',
      previousRentPaisa: entry.previousRentPaisa,
      newRentPaisa: entry.newRentPaisa,
      increasePaisa: entry.newRentPaisa - entry.previousRentPaisa,
      effectiveDate: utcToDateOnly(entry.effectiveDate),
      reason: entry.reason,
      note: entry.note,
      createdAt: entry.createdAt,
    };
  });
}

/** Next scheduled/due increases for the dashboard widget. */
export async function listUpcomingIncreases(ownerId: string, limit = 5) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const policies = await RentIncreasePolicyModel.find({
    ownerId: ownerObjectId,
    enabled: true,
    nextEffectiveDate: { $ne: null },
  }).sort({ nextEffectiveDate: 1 });
  const contexts = await loadContexts(ownerObjectId, policies);
  const result: Array<{
    id: string;
    tenancyId: string;
    tenantName: string;
    unitName: string;
    nextEffectiveDate: string;
    newRentPaisa: number;
    frequency: IncreaseFrequency;
  }> = [];
  for (const policy of policies) {
    const context = contexts.get(policy._id.toString());
    const tenancy = context?.tenancy;
    if (!context || !tenancy || tenancy.status !== 'active' || !policy.nextEffectiveDate) {
      continue;
    }
    const preview = buildPreview({
      currentRentPaisa: tenancy.monthlyRentPaisa,
      increaseType: policy.increaseType,
      increaseValue: policy.increaseValue,
      frequency: policy.frequency,
      customIntervalMonths: policy.customIntervalMonths ?? null,
      startDate: utcToDateOnly(policy.nextEffectiveDate),
      approvalMode: policy.approvalMode,
    });
    result.push({
      id: policy._id.toString(),
      tenancyId: policy.tenancyId.toString(),
      tenantName: context.tenantName,
      unitName: context.unitName,
      nextEffectiveDate: utcToDateOnly(policy.nextEffectiveDate),
      newRentPaisa: preview.newRentPaisa,
      frequency: policy.frequency,
    });
    if (result.length >= limit) {
      break;
    }
  }
  return result;
}

/** Ensures the policy id lookup helper is reachable for controllers needing tenancy routes. */
export { getPolicyViewForTenancy };
