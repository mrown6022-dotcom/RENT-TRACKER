import type { Types } from 'mongoose';
import { logAudit } from '../../utils/audit.js';
import { ApiError } from '../../utils/ApiError.js';
import {
  dateOnlyToUtc,
  isValidDateOnly,
  todayKarachi,
  utcToDateOnly,
} from '../../utils/dates.js';
import { assertObjectId } from '../../utils/objectId.js';
import { DepositModel } from '../deposits/deposit.model.js';
import { RentHistoryModel } from '../increases/rentHistory.model.js';
import { toTenantDto } from '../tenants/tenant.dto.js';
import { TenantModel } from '../tenants/tenant.model.js';
import { RentalUnitModel } from '../units/unit.model.js';
import { toTenancyDto } from './tenancy.dto.js';
import { TenancyModel } from './tenancy.model.js';
import type {
  CreateTenancyInput,
  EndTenancyInput,
  ListTenanciesQuery,
  RenewTenancyInput,
} from './tenancy.schema.js';

function isDuplicateKey(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: number }).code === 11_000
  );
}

async function requireTenant(ownerId: Types.ObjectId, tenantId: string) {
  const tenant = await TenantModel.findOne({
    _id: assertObjectId(tenantId, 'Tenant not found'),
    ownerId,
  });
  if (!tenant) {
    throw ApiError.notFound('Tenant not found');
  }
  return tenant;
}

async function requireUnit(ownerId: Types.ObjectId, unitId: string) {
  const unit = await RentalUnitModel.findOne({
    _id: assertObjectId(unitId, 'Unit not found'),
    ownerId,
  });
  if (!unit) {
    throw ApiError.notFound('Unit not found');
  }
  return unit;
}

export async function assertUnitAvailableForTenancy(ownerId: string, unitId: string): Promise<void> {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const unit = await RentalUnitModel.findOne({
    _id: assertObjectId(unitId, 'Unit not found'),
    ownerId: ownerObjectId,
  });
  if (!unit) {
    throw ApiError.notFound('Unit not found');
  }
  if (unit.isArchived) {
    throw new ApiError(400, 'INVALID_REQUEST', 'Archived units cannot be assigned to a tenant');
  }
  const active = await TenancyModel.exists({
    ownerId: ownerObjectId,
    unitId: unit._id,
    status: 'active',
  });
  if (active) {
    throw new ApiError(
      409,
      'UNIT_OCCUPIED',
      'This unit is already occupied by an active tenant. End the current tenancy first.',
    );
  }
}

export async function createTenancy(ownerId: string, input: CreateTenancyInput) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const tenant = await requireTenant(ownerObjectId, input.tenantId);
  const unit = await requireUnit(ownerObjectId, input.unitId);

  if (unit.isArchived) {
    throw new ApiError(400, 'INVALID_REQUEST', 'Archived units cannot be assigned to a tenant');
  }

  const unitOccupied = await TenancyModel.exists({
    ownerId: ownerObjectId,
    unitId: unit._id,
    status: 'active',
  });
  if (unitOccupied) {
    throw new ApiError(
      409,
      'UNIT_OCCUPIED',
      'This unit is already occupied by an active tenant. End the current tenancy first.',
    );
  }

  const tenantActive = await TenancyModel.exists({
    ownerId: ownerObjectId,
    tenantId: tenant._id,
    status: 'active',
  });
  if (tenantActive) {
    throw new ApiError(409, 'CONFLICT', 'This tenant already has an active tenancy');
  }

  const moveInDate = dateOnlyToUtc(input.moveInDate);
  const leaseStartStr = input.leaseStartDate ?? input.moveInDate;
  const leaseStartDate = dateOnlyToUtc(leaseStartStr);
  const leaseEndDate = input.leaseEndDate ? dateOnlyToUtc(input.leaseEndDate) : null;

  if (leaseEndDate && leaseEndDate.getTime() < leaseStartDate.getTime()) {
    throw new ApiError(400, 'INVALID_REQUEST', 'Lease end date cannot be before the lease start date');
  }
  if (leaseEndDate && input.moveInDate > utcToDateOnly(leaseEndDate)) {
    throw new ApiError(400, 'INVALID_REQUEST', 'Move-in date cannot be after the lease end date');
  }

  const dueDay = input.dueDay ?? unit.dueDay;
  let tenancy;
  try {
    tenancy = await TenancyModel.create({
      ownerId: ownerObjectId,
      tenantId: tenant._id,
      unitId: unit._id,
      monthlyRentPaisa: input.monthlyRentPaisa,
      dueDay,
      securityDepositPaisa: input.securityDepositPaisa,
      moveInDate,
      leaseStartDate,
      leaseEndDate,
      status: 'active',
    });
  } catch (error) {
    if (isDuplicateKey(error)) {
      throw new ApiError(
        409,
        'UNIT_OCCUPIED',
        'This unit or tenant already has an active tenancy',
      );
    }
    throw error;
  }

  await RentalUnitModel.updateOne(
    { _id: unit._id },
    { $set: { monthlyRentPaisa: input.monthlyRentPaisa, dueDay } },
  );

  if (tenant.status !== 'active') {
    await TenantModel.updateOne({ _id: tenant._id }, { $set: { status: 'active', archivedAt: null } });
    tenant.status = 'active';
    tenant.archivedAt = null;
  }

  await RentHistoryModel.create({
    ownerId: ownerObjectId,
    tenancyId: tenancy._id,
    previousRentPaisa: 0,
    newRentPaisa: input.monthlyRentPaisa,
    effectiveDate: moveInDate,
    reason: 'initial',
    note: 'Initial agreed rent',
  });

  if (input.securityDepositPaisa > 0) {
    await DepositModel.create({
      ownerId: ownerObjectId,
      tenancyId: tenancy._id,
      tenantId: tenant._id,
      unitId: unit._id,
      initialAmountPaisa: input.securityDepositPaisa,
      receivedDate: moveInDate,
      balancePaisa: input.securityDepositPaisa,
    });
  }

  await logAudit(ownerObjectId, {
    action: 'tenancy_created',
    entityType: 'tenancy',
    entityId: tenancy._id.toString(),
    summary: `${tenant.fullName} assigned to ${unit.name} at ${(input.monthlyRentPaisa / 100).toLocaleString('en-PK')} PKR/month`,
    meta: { tenantId: tenant._id.toString(), unitId: unit._id.toString() },
  });

  return getTenancyById(ownerId, tenancy._id.toString());
}

async function enrichTenancies<T extends ReturnType<typeof toTenancyDto>>(items: T[]) {
  const tenantIds = [...new Set(items.map((item) => item.tenantId))];
  const unitIds = [...new Set(items.map((item) => item.unitId))];
  const [tenants, units] = await Promise.all([
    TenantModel.find({ _id: { $in: tenantIds } }),
    RentalUnitModel.find({ _id: { $in: unitIds } }),
  ]);
  const tenantMap = new Map(tenants.map((tenant) => [tenant._id.toString(), tenant]));
  const unitMap = new Map(units.map((unit) => [unit._id.toString(), unit]));

  return items.map((item) => ({
    ...item,
    tenantName: tenantMap.get(item.tenantId)?.fullName ?? 'Unknown tenant',
    tenantPhone: tenantMap.get(item.tenantId)?.phone ?? '',
    unitName: unitMap.get(item.unitId)?.name ?? 'Unknown unit',
    unitNumber: unitMap.get(item.unitId)?.unitNumber ?? '',
  }));
}

export async function listTenancies(ownerId: string, filters: ListTenanciesQuery = {}) {
  const query: Record<string, unknown> = { ownerId: assertObjectId(ownerId, 'Owner not found') };
  if (filters.status) {
    query.status = filters.status;
  }
  if (filters.tenantId) {
    query.tenantId = assertObjectId(filters.tenantId, 'Tenant not found');
  }
  if (filters.unitId) {
    query.unitId = assertObjectId(filters.unitId, 'Unit not found');
  }
  const tenancies = await TenancyModel.find(query).sort({ status: 1, createdAt: -1 });
  return enrichTenancies(tenancies.map((tenancy) => toTenancyDto(tenancy)));
}

export async function getTenancyById(ownerId: string, tenancyId: string) {
  const tenancy = await TenancyModel.findOne({
    _id: assertObjectId(tenancyId, 'Tenancy not found'),
    ownerId: assertObjectId(ownerId, 'Owner not found'),
  });
  if (!tenancy) {
    throw ApiError.notFound('Tenancy not found');
  }
  const [enriched] = await enrichTenancies([toTenancyDto(tenancy)]);
  if (!enriched) {
    throw ApiError.notFound('Tenancy not found');
  }
  return enriched;
}

export async function renewTenancy(ownerId: string, tenancyId: string, input: RenewTenancyInput) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const tenancy = await TenancyModel.findOne({
    _id: assertObjectId(tenancyId, 'Tenancy not found'),
    ownerId: ownerObjectId,
  });
  if (!tenancy) {
    throw ApiError.notFound('Tenancy not found');
  }
  if (tenancy.status !== 'active') {
    throw new ApiError(409, 'CONFLICT', 'Only active tenancies can be renewed');
  }

  const today = todayKarachi();
  if (input.leaseEndDate < today) {
    throw new ApiError(400, 'INVALID_REQUEST', 'New lease end date must be today or later');
  }
  if (tenancy.leaseEndDate) {
    const currentEnd = utcToDateOnly(tenancy.leaseEndDate);
    if (currentEnd >= today && input.leaseEndDate < currentEnd) {
      throw new ApiError(
        400,
        'INVALID_REQUEST',
        'New lease end date cannot be before the current lease end date',
      );
    }
  }

  const previousRentPaisa = tenancy.monthlyRentPaisa;
  const newRentPaisa = input.newMonthlyRentPaisa ?? previousRentPaisa;
  const newLeaseEndDate = dateOnlyToUtc(input.leaseEndDate);

  tenancy.renewalHistory.push({
    renewedAt: new Date(),
    previousLeaseEndDate: tenancy.leaseEndDate ?? null,
    newLeaseEndDate,
    previousRentPaisa,
    newRentPaisa,
    notes: input.notes,
  });
  tenancy.leaseEndDate = newLeaseEndDate;
  tenancy.monthlyRentPaisa = newRentPaisa;
  await tenancy.save();

  if (newRentPaisa !== previousRentPaisa) {
    await RentalUnitModel.updateOne(
      { _id: tenancy.unitId, ownerId: ownerObjectId },
      { $set: { monthlyRentPaisa: newRentPaisa } },
    );
    await RentHistoryModel.create({
      ownerId: ownerObjectId,
      tenancyId: tenancy._id,
      previousRentPaisa,
      newRentPaisa,
      effectiveDate: newLeaseEndDate,
      reason: 'renewal',
      note: input.notes || 'Rent updated on lease renewal',
    });
  }

  await logAudit(ownerObjectId, {
    action: 'tenancy_renewed',
    entityType: 'tenancy',
    entityId: tenancy._id.toString(),
    summary: `Lease renewed until ${input.leaseEndDate}`,
    meta: { previousRentPaisa, newRentPaisa },
  });

  return getTenancyById(ownerId, tenancyId);
}

export async function endTenancy(ownerId: string, tenancyId: string, input: EndTenancyInput) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const tenancy = await TenancyModel.findOne({
    _id: assertObjectId(tenancyId, 'Tenancy not found'),
    ownerId: ownerObjectId,
  });
  if (!tenancy) {
    throw ApiError.notFound('Tenancy not found');
  }
  if (tenancy.status !== 'active') {
    throw new ApiError(409, 'CONFLICT', 'This tenancy has already ended');
  }
  if (!isValidDateOnly(input.moveOutDate)) {
    throw new ApiError(400, 'INVALID_REQUEST', 'Invalid move-out date');
  }
  const moveIn = utcToDateOnly(tenancy.moveInDate);
  if (input.moveOutDate < moveIn) {
    throw new ApiError(400, 'INVALID_REQUEST', 'Move-out date cannot be before the move-in date');
  }

  tenancy.status = 'ended';
  tenancy.moveOutDate = dateOnlyToUtc(input.moveOutDate);
  tenancy.endReason = input.reason;
  await tenancy.save();

  const tenant = await TenantModel.findOne({ _id: tenancy.tenantId, ownerId: ownerObjectId });
  if (tenant) {
    const stillActive = await TenancyModel.exists({
      ownerId: ownerObjectId,
      tenantId: tenant._id,
      status: 'active',
    });
    if (!stillActive) {
      tenant.status = 'archived';
      tenant.archivedAt = new Date();
      await tenant.save();
    }
  }

  await logAudit(ownerObjectId, {
    action: 'tenancy_ended',
    entityType: 'tenancy',
    entityId: tenancy._id.toString(),
    summary: `Tenancy ended on ${input.moveOutDate}`,
    meta: { reason: input.reason },
  });

  return getTenancyById(ownerId, tenancyId);
}

export { toTenantDto };
