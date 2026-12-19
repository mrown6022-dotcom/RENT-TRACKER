import { Types } from 'mongoose';
import { logAudit } from '../../utils/audit.js';
import { ApiError } from '../../utils/ApiError.js';
import { todayKarachi } from '../../utils/dates.js';
import { assertObjectId } from '../../utils/objectId.js';
import { toTenancyDto } from '../tenancies/tenancy.dto.js';
import { TenancyModel } from '../tenancies/tenancy.model.js';
import * as tenancyService from '../tenancies/tenancy.service.js';
import { RentalUnitModel } from '../units/unit.model.js';
import { toTenantDto } from './tenant.dto.js';
import { TenantModel, type TenantDocument } from './tenant.model.js';
import type {
  ArchiveTenantInput,
  CreateTenantInput,
  ListTenantsQuery,
  UpdateTenantInput,
} from './tenant.schema.js';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function buildTenantViews(ownerId: Types.ObjectId, tenantIds: Types.ObjectId[]) {
  const activeTenancies = await TenancyModel.find({
    ownerId,
    tenantId: { $in: tenantIds },
    status: 'active',
  });
  const unitIds = activeTenancies.map((tenancy) => tenancy.unitId);
  const units = await RentalUnitModel.find({ _id: { $in: unitIds } });
  const unitMap = new Map(units.map((unit) => [unit._id.toString(), unit]));
  const tenancyByTenant = new Map(
    activeTenancies.map((tenancy) => [tenancy.tenantId.toString(), tenancy]),
  );

  return (tenant: TenantDocument) => {
    const tenancy = tenancyByTenant.get(tenant._id.toString());
    const unit = tenancy ? unitMap.get(tenancy.unitId.toString()) : undefined;
    return {
      id: tenant._id.toString(),
      fullName: tenant.fullName,
      phone: tenant.phone,
      cnic: tenant.cnic,
      emergencyContact: tenant.emergencyContact,
      notes: tenant.notes,
      status: tenant.status,
      archivedAt: tenant.archivedAt,
      createdAt: tenant.createdAt,
      updatedAt: tenant.updatedAt,
      unitId: unit?._id.toString() ?? null,
      unitName: unit?.name ?? null,
      unitNumber: unit?.unitNumber ?? null,
      currentTenancy: tenancy
        ? {
            ...toTenancyDto(tenancy),
            unitName: unit?.name ?? 'Unknown unit',
            unitNumber: unit?.unitNumber ?? '',
          }
        : null,
    };
  };
}

export async function listTenants(ownerId: string, query: ListTenantsQuery = {}) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const filter: Record<string, unknown> = { ownerId: ownerObjectId };
  if (query.status) {
    filter.status = query.status;
  }
  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ fullName: regex }, { phone: regex }, { cnic: regex }];
  }

  const tenants = await TenantModel.find(filter).sort({ status: 1, fullName: 1 });
  const view = await buildTenantViews(
    ownerObjectId,
    tenants.map((tenant) => tenant._id),
  );
  let views = tenants.map((tenant) => view(tenant));

  if (query.unitId) {
    const unitObjectId = assertObjectId(query.unitId, 'Unit not found');
    views = views.filter((tenant) => tenant.unitId === unitObjectId.toString());
  }
  return views;
}

export async function getTenantProfile(ownerId: string, tenantId: string) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const tenant = await TenantModel.findOne({
    _id: assertObjectId(tenantId, 'Tenant not found'),
    ownerId: ownerObjectId,
  });
  if (!tenant) {
    throw ApiError.notFound('Tenant not found');
  }

  const tenancies = await TenancyModel.find({
    ownerId: ownerObjectId,
    tenantId: tenant._id,
  }).sort({ createdAt: -1, _id: -1 });
  const unitIds = [...new Set(tenancies.map((tenancy) => tenancy.unitId.toString()))];
  const units = await RentalUnitModel.find({
    _id: { $in: unitIds.map((id) => new Types.ObjectId(id)) },
  });
  const unitMap = new Map(units.map((unit) => [unit._id.toString(), unit]));

  const history = tenancies.map((tenancy) => {
    const unit = unitMap.get(tenancy.unitId.toString());
    return {
      ...toTenancyDto(tenancy),
      unitName: unit?.name ?? 'Unknown unit',
      unitNumber: unit?.unitNumber ?? '',
    };
  });
  const currentTenancy = history.find((item) => item.status === 'active') ?? null;

  return {
    tenant: toTenantDto(tenant),
    currentTenancy,
    tenancyHistory: history,
  };
}

export async function createTenant(ownerId: string, input: CreateTenantInput) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  await tenancyService.assertUnitAvailableForTenancy(ownerId, input.unitId);

  const tenant = await TenantModel.create({
    ownerId: ownerObjectId,
    fullName: input.fullName,
    phone: input.phone,
    cnic: input.cnic,
    emergencyContact: input.emergencyContact,
    notes: input.notes,
    status: 'active',
  });

  try {
    await tenancyService.createTenancy(ownerId, {
      tenantId: tenant._id.toString(),
      unitId: input.unitId,
      monthlyRentPaisa: input.monthlyRentPaisa,
      dueDay: input.dueDay,
      securityDepositPaisa: input.securityDepositPaisa,
      moveInDate: input.moveInDate,
      leaseStartDate: input.leaseStartDate,
      leaseEndDate: input.leaseEndDate,
    });
  } catch (error) {
    await TenantModel.deleteOne({ _id: tenant._id });
    throw error;
  }

  await logAudit(ownerObjectId, {
    action: 'tenant_created',
    entityType: 'tenant',
    entityId: tenant._id.toString(),
    summary: `Tenant "${tenant.fullName}" added`,
  });

  return getTenantProfile(ownerId, tenant._id.toString());
}

export async function updateTenant(ownerId: string, tenantId: string, input: UpdateTenantInput) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const tenant = await TenantModel.findOne({
    _id: assertObjectId(tenantId, 'Tenant not found'),
    ownerId: ownerObjectId,
  });
  if (!tenant) {
    throw ApiError.notFound('Tenant not found');
  }
  if (input.fullName !== undefined) tenant.fullName = input.fullName;
  if (input.phone !== undefined) tenant.phone = input.phone;
  if (input.cnic !== undefined) tenant.cnic = input.cnic;
  if (input.emergencyContact !== undefined) tenant.emergencyContact = input.emergencyContact;
  if (input.notes !== undefined) tenant.notes = input.notes;
  await tenant.save();

  await logAudit(ownerObjectId, {
    action: 'tenant_updated',
    entityType: 'tenant',
    entityId: tenant._id.toString(),
    summary: `Tenant "${tenant.fullName}" updated`,
  });

  return getTenantProfile(ownerId, tenantId);
}

export async function archiveTenant(ownerId: string, tenantId: string, input: ArchiveTenantInput) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const tenant = await TenantModel.findOne({
    _id: assertObjectId(tenantId, 'Tenant not found'),
    ownerId: ownerObjectId,
  });
  if (!tenant) {
    throw ApiError.notFound('Tenant not found');
  }

  const activeTenancy = await TenancyModel.findOne({
    ownerId: ownerObjectId,
    tenantId: tenant._id,
    status: 'active',
  });

  if (activeTenancy) {
    await tenancyService.endTenancy(ownerId, activeTenancy._id.toString(), {
      moveOutDate: input.moveOutDate ?? todayKarachi(),
      reason: input.reason,
    });
    return { archived: true, tenancyEnded: true };
  }

  if (tenant.status !== 'archived') {
    tenant.status = 'archived';
    tenant.archivedAt = new Date();
    await tenant.save();
    await logAudit(ownerObjectId, {
      action: 'tenant_archived',
      entityType: 'tenant',
      entityId: tenant._id.toString(),
      summary: `Tenant "${tenant.fullName}" archived`,
    });
  }
  return { archived: true, tenancyEnded: false };
}

export async function deleteTenant(ownerId: string, tenantId: string) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const tenant = await TenantModel.findOne({
    _id: assertObjectId(tenantId, 'Tenant not found'),
    ownerId: ownerObjectId,
  });
  if (!tenant) {
    throw ApiError.notFound('Tenant not found');
  }

  const activeTenancy = await TenancyModel.findOne({
    ownerId: ownerObjectId,
    tenantId: tenant._id,
    status: 'active',
  });

  if (activeTenancy) {
    await tenancyService.endTenancy(ownerId, activeTenancy._id.toString(), {
      moveOutDate: todayKarachi(),
      reason: 'Tenant deleted',
    });
  }

  tenant.status = 'deleted';
  tenant.deletedAt = new Date();
  await tenant.save();

  await logAudit(ownerObjectId, {
    action: 'tenant_deleted',
    entityType: 'tenant',
    entityId: tenant._id.toString(),
    summary: `Tenant "${tenant.fullName}" deleted`,
  });

  return { deleted: true };
}
