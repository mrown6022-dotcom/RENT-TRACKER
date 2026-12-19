import { client } from '../../lib/api/client';
import type { ApiSuccess } from '../../types/api';
import type {
  Property,
  RentIncreasePolicyView,
  RentIncreasePreview,
  RentIncreaseHistoryEntry,
  TenancyView,
  TenantListItem,
  TenantProfile,
  UnitFloor,
  UnitView,
  UpcomingIncrease,
  UpsertPolicyInput,
  ApplyIncreaseInput,
  ManualAdjustmentInput,
} from '../../types/rental';

function enc(value: string): string {
  return encodeURIComponent(value);
}

// Property
export async function getProperty(): Promise<Property> {
  const res = await client.get<ApiSuccess<Property>>('/property');
  return res.data.data;
}

export async function updateProperty(input: { name: string; address: string }): Promise<Property> {
  const res = await client.put<ApiSuccess<Property>>('/property', input);
  return res.data.data;
}

// Units
export interface UnitInput {
  name: string;
  unitNumber: string;
  floor: UnitFloor;
  monthlyRentPaisa: number;
  dueDay: number;
  notes: string;
}

export async function listUnits(
  params: { includeArchived?: boolean; status?: 'occupied' | 'vacant' } = {},
): Promise<UnitView[]> {
  const res = await client.get<ApiSuccess<UnitView[]>>('/units', {
    params: {
      ...(params.includeArchived ? { includeArchived: 'true' } : {}),
      ...(params.status ? { status: params.status } : {}),
    },
  });
  return res.data.data;
}

export async function createUnit(input: UnitInput): Promise<UnitView> {
  const res = await client.post<ApiSuccess<UnitView>>('/units', input);
  return res.data.data;
}

export async function updateUnit(id: string, input: Partial<UnitInput>): Promise<UnitView> {
  const res = await client.patch<ApiSuccess<UnitView>>(`/units/${enc(id)}`, input);
  return res.data.data;
}

export async function archiveUnit(id: string): Promise<void> {
  await client.delete(`/units/${enc(id)}`);
}

export async function restoreUnit(id: string): Promise<UnitView> {
  const res = await client.post<ApiSuccess<UnitView>>(`/units/${enc(id)}/restore`);
  return res.data.data;
}

// Tenants
export async function listTenants(
  params: { search?: string; status?: 'active' | 'archived'; unitId?: string } = {},
): Promise<TenantListItem[]> {
  const res = await client.get<ApiSuccess<TenantListItem[]>>('/tenants', { params });
  return res.data.data;
}

export async function getTenantProfile(id: string): Promise<TenantProfile> {
  const res = await client.get<ApiSuccess<TenantProfile>>(`/tenants/${enc(id)}`);
  return res.data.data;
}

export interface CreateTenantInput {
  fullName: string;
  phone: string;
  cnic: string;
  emergencyContact: string;
  notes: string;
  unitId: string;
  monthlyRentPaisa: number;
  dueDay: number;
  securityDepositPaisa: number;
  moveInDate: string;
  leaseStartDate?: string;
  leaseEndDate?: string;
}

export async function createTenant(input: CreateTenantInput): Promise<TenantProfile> {
  const res = await client.post<ApiSuccess<TenantProfile>>('/tenants', input);
  return res.data.data;
}

export async function updateTenant(
  id: string,
  input: Partial<Pick<TenantListItem, 'fullName' | 'phone' | 'cnic' | 'emergencyContact' | 'notes'>>,
): Promise<TenantProfile> {
  const res = await client.patch<ApiSuccess<TenantProfile>>(`/tenants/${enc(id)}`, input);
  return res.data.data;
}

export async function archiveTenant(
  id: string,
  input: { moveOutDate?: string; reason?: string } = {},
): Promise<{ archived: boolean; tenancyEnded: boolean }> {
  const res = await client.post<ApiSuccess<{ archived: boolean; tenancyEnded: boolean }>>(
    `/tenants/${enc(id)}/archive`,
    input,
  );
  return res.data.data;
}

export async function deleteTenant(id: string): Promise<{ deleted: boolean }> {
  await client.delete(`/tenants/${enc(id)}`);
  return { deleted: true };
}

// Tenancies
export async function listTenancies(
  params: { status?: 'active' | 'ended'; tenantId?: string; unitId?: string } = {},
): Promise<TenancyView[]> {
  const res = await client.get<ApiSuccess<TenancyView[]>>('/tenancies', { params });
  return res.data.data;
}

export async function renewTenancy(
  id: string,
  input: { leaseEndDate: string; newMonthlyRentPaisa?: number; notes?: string },
): Promise<TenancyView> {
  const res = await client.post<ApiSuccess<TenancyView>>(`/tenancies/${enc(id)}/renew`, input);
  return res.data.data;
}

export async function endTenancy(
  id: string,
  input: { moveOutDate: string; reason?: string },
): Promise<TenancyView> {
  const res = await client.post<ApiSuccess<TenancyView>>(`/tenancies/${enc(id)}/end`, input);
  return res.data.data;
}

// Rent Increases
export async function listRentIncreasePolicies(): Promise<RentIncreasePolicyView[]> {
  const res = await client.get<ApiSuccess<RentIncreasePolicyView[]>>('/rent-increases');
  return res.data.data;
}

export async function getRentIncreasePolicy(tenancyId: string): Promise<RentIncreasePolicyView> {
  const res = await client.get<ApiSuccess<RentIncreasePolicyView>>(`/rent-increases/${enc(tenancyId)}`);
  return res.data.data;
}

export async function previewRentIncrease(params: {
  tenancyId: string;
  increaseType?: string;
  increaseValue?: string;
  frequency?: string;
  customIntervalMonths?: string;
  startDate?: string;
  approvalMode?: string;
  reminderEnabled?: string;
}): Promise<{ tenancyId: string; tenantName: string; unitName: string; unitNumber: string; currentRentPaisa: number; preview: RentIncreasePreview }> {
  const res = await client.get<ApiSuccess<{ tenancyId: string; tenantName: string; unitName: string; unitNumber: string; currentRentPaisa: number; preview: RentIncreasePreview }>>('/rent-increases/preview', { params });
  return res.data.data;
}

export async function upsertRentIncreasePolicy(tenancyId: string, input: UpsertPolicyInput): Promise<RentIncreasePolicyView> {
  const res = await client.put<ApiSuccess<RentIncreasePolicyView>>(`/rent-increases/${enc(tenancyId)}`, input);
  return res.data.data;
}

export async function deleteRentIncreasePolicy(tenancyId: string): Promise<{ deleted: boolean }> {
  await client.delete(`/rent-increases/${enc(tenancyId)}`);
  return { deleted: true };
}

export async function applyRentIncrease(tenancyId: string, input: ApplyIncreaseInput): Promise<{ applied: { tenancyId: string; previousRentPaisa: number; newRentPaisa: number; effectiveDate: string; nextEffectiveDate: string; note: string; appliedAt: string }; policy: RentIncreasePolicyView }> {
  const res = await client.post<ApiSuccess<{ applied: { tenancyId: string; previousRentPaisa: number; newRentPaisa: number; effectiveDate: string; nextEffectiveDate: string; note: string; appliedAt: string }; policy: RentIncreasePolicyView }>>(`/rent-increases/${enc(tenancyId)}/apply`, input);
  return res.data.data;
}

export async function manualRentAdjustment(tenancyId: string, input: ManualAdjustmentInput): Promise<{ tenancyId: string; previousRentPaisa: number; newRentPaisa: number; effectiveDate: string; reason: string; historyId: string }> {
  const res = await client.post<ApiSuccess<{ tenancyId: string; previousRentPaisa: number; newRentPaisa: number; effectiveDate: string; reason: string; historyId: string }>>(`/rent-increases/${enc(tenancyId)}/manual-adjustment`, input);
  return res.data.data;
}

export async function listRentIncreaseHistory(params: { tenancyId?: string; limit?: number } = {}): Promise<RentIncreaseHistoryEntry[]> {
  const res = await client.get<ApiSuccess<RentIncreaseHistoryEntry[]>>('/rent-increases/history', { params });
  return res.data.data;
}

export async function listUpcomingIncreases(limit = 5): Promise<UpcomingIncrease[]> {
  const res = await client.get<ApiSuccess<UpcomingIncrease[]>>('/dashboard/upcoming-increases', { params: { limit } });
  return res.data.data;
}
