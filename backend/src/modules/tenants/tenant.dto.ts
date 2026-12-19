import type { TenantDocument } from './tenant.model.js';

export function toTenantDto(tenant: TenantDocument) {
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
  };
}

export type TenantDto = ReturnType<typeof toTenantDto>;
