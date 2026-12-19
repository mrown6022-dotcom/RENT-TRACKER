import type { Types } from 'mongoose';
import { logAudit } from '../../utils/audit.js';
import { ApiError } from '../../utils/ApiError.js';
import { assertObjectId } from '../../utils/objectId.js';
import { toTenancyDto } from '../tenancies/tenancy.dto.js';
import { TenancyModel } from '../tenancies/tenancy.model.js';
import { TenantModel } from '../tenants/tenant.model.js';
import { toUnitDto } from './unit.dto.js';
import { RentalUnitModel, type RentalUnitDocument } from './unit.model.js';
import type { CreateUnitInput, ListUnitsQuery, UpdateUnitInput } from './unit.schema.js';

const DEFAULT_UNITS = [
  {
    name: 'Ground floor',
    unitNumber: 'GF-01',
    floor: 'ground' as const,
    monthlyRentPaisa: 0,
    dueDay: 5,
  },
  {
    name: 'First floor',
    unitNumber: 'FF-01',
    floor: 'first' as const,
    monthlyRentPaisa: 0,
    dueDay: 5,
  },
];

function isDuplicateKey(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: number }).code === 11_000
  );
}

/** Seed the two default units (Ground floor, First floor) once per owner. */
export async function ensureDefaultUnits(ownerId: string | Types.ObjectId) {
  const ownerObjectId = assertObjectId(ownerId.toString(), 'Owner not found');
  const existing = await RentalUnitModel.countDocuments({ ownerId: ownerObjectId });
  if (existing > 0) {
    return;
  }
  for (const unit of DEFAULT_UNITS) {
    try {
      await RentalUnitModel.create({ ownerId: ownerObjectId, ...unit });
    } catch (error) {
      if (!isDuplicateKey(error)) {
        throw error;
      }
    }
  }
}

async function buildUnitViews(ownerId: Types.ObjectId, units: RentalUnitDocument[]) {
  const activeTenancies = await TenancyModel.find({ ownerId, status: 'active' });
  const tenantIds = activeTenancies.map((tenancy) => tenancy.tenantId);
  const tenants = await TenantModel.find({ _id: { $in: tenantIds } });
  const tenantMap = new Map(tenants.map((tenant) => [tenant._id.toString(), tenant]));
  const tenancyMap = new Map(activeTenancies.map((tenancy) => [tenancy.unitId.toString(), tenancy]));

  return units.map((unit) => {
    const tenancy = tenancyMap.get(unit._id.toString());
    const tenant = tenancy ? tenantMap.get(tenancy.tenantId.toString()) : undefined;
    return {
      ...toUnitDto(unit),
      occupied: Boolean(tenancy),
      occupancyStatus: tenancy ? ('occupied' as const) : ('vacant' as const),
      currentTenant: tenant?.fullName ?? null,
      activeTenancy: tenancy
        ? {
            ...toTenancyDto(tenancy),
            tenantName: tenant?.fullName ?? 'Unknown tenant',
            tenantPhone: tenant?.phone ?? '',
          }
        : null,
    };
  });
}

const FLOOR_ORDER: Record<string, number> = { ground: 0, first: 1, other: 2 };

export async function listUnits(ownerId: string, query: Partial<ListUnitsQuery> = {}) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  await ensureDefaultUnits(ownerObjectId);

  const filter: Record<string, unknown> = { ownerId: ownerObjectId };
  if (!query.includeArchived) {
    filter.isArchived = false;
  }
  const units = await RentalUnitModel.find(filter);
  units.sort((a, b) => {
    const floorDiff = (FLOOR_ORDER[a.floor] ?? 2) - (FLOOR_ORDER[b.floor] ?? 2);
    if (floorDiff !== 0) {
      return floorDiff;
    }
    return a.createdAt.getTime() - b.createdAt.getTime();
  });

  const views = await buildUnitViews(ownerObjectId, units);
  if (query.status) {
    return views.filter((unit) => unit.occupancyStatus === query.status);
  }
  return views;
}

export async function getUnitById(ownerId: string, unitId: string) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const unit = await RentalUnitModel.findOne({
    _id: assertObjectId(unitId, 'Unit not found'),
    ownerId: ownerObjectId,
  });
  if (!unit) {
    throw ApiError.notFound('Unit not found');
  }
  const [view] = await buildUnitViews(ownerObjectId, [unit]);
  if (!view) {
    throw ApiError.notFound('Unit not found');
  }
  return view;
}

export async function createUnit(ownerId: string, input: CreateUnitInput) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  await ensureDefaultUnits(ownerObjectId);
  let unit;
  try {
    unit = await RentalUnitModel.create({ ownerId: ownerObjectId, ...input });
  } catch (error) {
    if (isDuplicateKey(error)) {
      throw new ApiError(409, 'CONFLICT', 'A unit with this unit number already exists');
    }
    throw error;
  }
  await logAudit(ownerObjectId, {
    action: 'unit_created',
    entityType: 'unit',
    entityId: unit._id.toString(),
    summary: `Unit "${unit.name}" (${unit.unitNumber}) added`,
  });
  return getUnitById(ownerId, unit._id.toString());
}

export async function updateUnit(ownerId: string, unitId: string, input: UpdateUnitInput) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const unit = await RentalUnitModel.findOne({
    _id: assertObjectId(unitId, 'Unit not found'),
    ownerId: ownerObjectId,
  });
  if (!unit) {
    throw ApiError.notFound('Unit not found');
  }
  if (unit.isArchived) {
    throw new ApiError(409, 'CONFLICT', 'Archived units cannot be edited. Restore the unit first.');
  }

  const activeTenancy = await TenancyModel.findOne({
    ownerId: ownerObjectId,
    unitId: unit._id,
    status: 'active',
  });
  if (
    activeTenancy &&
    ((input.monthlyRentPaisa !== undefined && input.monthlyRentPaisa !== unit.monthlyRentPaisa) ||
      (input.dueDay !== undefined && input.dueDay !== unit.dueDay))
  ) {
    throw new ApiError(
      409,
      'CONFLICT',
      'Rent and due day for an occupied unit are managed through its active tenancy',
    );
  }

  if (input.name !== undefined) unit.name = input.name;
  if (input.unitNumber !== undefined) unit.unitNumber = input.unitNumber;
  if (input.floor !== undefined) unit.floor = input.floor;
  if (input.monthlyRentPaisa !== undefined) unit.monthlyRentPaisa = input.monthlyRentPaisa;
  if (input.dueDay !== undefined) unit.dueDay = input.dueDay;
  if (input.notes !== undefined) unit.notes = input.notes;

  try {
    await unit.save();
  } catch (error) {
    if (isDuplicateKey(error)) {
      throw new ApiError(409, 'CONFLICT', 'A unit with this unit number already exists');
    }
    throw error;
  }

  await logAudit(ownerObjectId, {
    action: 'unit_updated',
    entityType: 'unit',
    entityId: unit._id.toString(),
    summary: `Unit "${unit.name}" updated`,
  });
  return getUnitById(ownerId, unitId);
}

export async function archiveUnit(ownerId: string, unitId: string) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const unit = await RentalUnitModel.findOne({
    _id: assertObjectId(unitId, 'Unit not found'),
    ownerId: ownerObjectId,
  });
  if (!unit) {
    throw ApiError.notFound('Unit not found');
  }
  const activeTenancy = await TenancyModel.exists({
    ownerId: ownerObjectId,
    unitId: unit._id,
    status: 'active',
  });
  if (activeTenancy) {
    throw new ApiError(
      409,
      'UNIT_OCCUPIED',
      'This unit has an active tenant. End the tenancy before archiving it.',
    );
  }
  if (!unit.isArchived) {
    unit.isArchived = true;
    unit.archivedAt = new Date();
    await unit.save();
    await logAudit(ownerObjectId, {
      action: 'unit_archived',
      entityType: 'unit',
      entityId: unit._id.toString(),
      summary: `Unit "${unit.name}" archived`,
    });
  }
  return { archived: true };
}

export async function restoreUnit(ownerId: string, unitId: string) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const unit = await RentalUnitModel.findOne({
    _id: assertObjectId(unitId, 'Unit not found'),
    ownerId: ownerObjectId,
  });
  if (!unit) {
    throw ApiError.notFound('Unit not found');
  }
  if (unit.isArchived) {
    unit.isArchived = false;
    unit.archivedAt = null;
    await unit.save();
    await logAudit(ownerObjectId, {
      action: 'unit_restored',
      entityType: 'unit',
      entityId: unit._id.toString(),
      summary: `Unit "${unit.name}" restored`,
    });
  }
  return getUnitById(ownerId, unitId);
}
