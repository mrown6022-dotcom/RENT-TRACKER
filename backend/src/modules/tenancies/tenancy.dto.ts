import { addDaysDateOnly, todayKarachi, utcToDateOnly } from '../../utils/dates.js';
import type { TenancyDocument } from './tenancy.model.js';

export type LeaseStatus = 'active' | 'expiring_soon' | 'expired' | 'ended' | 'renewed';

export function computeLeaseStatus(
  tenancy: Pick<TenancyDocument, 'status' | 'leaseEndDate' | 'renewalHistory'>,
): LeaseStatus {
  if (tenancy.status === 'ended') {
    return 'ended';
  }
  if (!tenancy.leaseEndDate) {
    return 'active';
  }
  const today = todayKarachi();
  const end = utcToDateOnly(tenancy.leaseEndDate);
  if (end < today) {
    return 'expired';
  }
  if (end <= addDaysDateOnly(today, 30)) {
    return 'expiring_soon';
  }
  return tenancy.renewalHistory.length > 0 ? 'renewed' : 'active';
}

export function toTenancyDto(tenancy: TenancyDocument) {
  return {
    id: tenancy._id.toString(),
    tenantId: tenancy.tenantId.toString(),
    unitId: tenancy.unitId.toString(),
    monthlyRentPaisa: tenancy.monthlyRentPaisa,
    dueDay: tenancy.dueDay,
    securityDepositPaisa: tenancy.securityDepositPaisa,
    moveInDate: tenancy.moveInDate,
    leaseStartDate: tenancy.leaseStartDate,
    leaseEndDate: tenancy.leaseEndDate,
    status: tenancy.status,
    leaseStatus: computeLeaseStatus(tenancy),
    moveOutDate: tenancy.moveOutDate,
    endReason: tenancy.endReason,
    renewalHistory: tenancy.renewalHistory.map((item) => ({
      renewedAt: item.renewedAt,
      previousLeaseEndDate: item.previousLeaseEndDate,
      newLeaseEndDate: item.newLeaseEndDate,
      previousRentPaisa: item.previousRentPaisa,
      newRentPaisa: item.newRentPaisa,
      notes: item.notes,
    })),
    createdAt: tenancy.createdAt,
    updatedAt: tenancy.updatedAt,
  };
}

export type TenancyDto = ReturnType<typeof toTenancyDto>;
