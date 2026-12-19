import { ApiError } from '../../utils/ApiError.js';
import {
  addDaysDateOnly,
  addMonths,
  currentMonthKarachi,
  todayKarachi,
  utcToDateOnly,
  yearMonths,
} from '../../utils/dates.js';
import { percentage } from '../../utils/money.js';
import { assertObjectId } from '../../utils/objectId.js';
import { PaymentModel } from '../payments/payment.model.js';
import { generateInvoicesForMonth } from '../rent/rent.service.js';
import { invoiceBalancePaisa, toInvoiceDto } from '../rent/rent.dto.js';
import { RentInvoiceModel } from '../rent/rentInvoice.model.js';
import { TenancyModel } from '../tenancies/tenancy.model.js';
import { TenantModel } from '../tenants/tenant.model.js';
import { RentalUnitModel } from '../units/unit.model.js';
import { ensureDefaultUnits } from '../units/unit.service.js';

interface MonthAggregate {
  _id: string;
  expectedPaisa: number;
  collectedPaisa: number;
}

function emptyMonthSeries(months: string[]) {
  return months.map((month) => ({
    month,
    expectedPaisa: 0,
    collectedPaisa: 0,
    outstandingPaisa: 0,
  }));
}

function applyAggregates(
  series: Array<{ month: string; expectedPaisa: number; collectedPaisa: number; outstandingPaisa: number }>,
  aggregates: MonthAggregate[],
) {
  const map = new Map(aggregates.map((row) => [row._id, row]));
  for (const entry of series) {
    const row = map.get(entry.month);
    if (row) {
      entry.expectedPaisa = row.expectedPaisa ?? 0;
      entry.collectedPaisa = row.collectedPaisa ?? 0;
      entry.outstandingPaisa = Math.max(0, entry.expectedPaisa - entry.collectedPaisa);
    }
  }
  return series;
}

function seriesTotals(
  series: Array<{ month: string; expectedPaisa: number; collectedPaisa: number; outstandingPaisa: number }>,
) {
  const expectedPaisa = series.reduce((sum, item) => sum + item.expectedPaisa, 0);
  const collectedPaisa = series.reduce((sum, item) => sum + item.collectedPaisa, 0);
  const outstandingPaisa = series.reduce((sum, item) => sum + item.outstandingPaisa, 0);
  return {
    expectedPaisa,
    collectedPaisa,
    outstandingPaisa,
    collectionRate: percentage(collectedPaisa, expectedPaisa),
  };
}

export async function getDashboard(ownerId: string, yearInput?: string) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const currentMonth = currentMonthKarachi();
  const today = todayKarachi();
  const currentYear = Number(currentMonth.slice(0, 4));
  let year = currentYear;
  if (yearInput !== undefined) {
    if (!/^\d{4}$/.test(yearInput) || Number(yearInput) < 2000 || Number(yearInput) > 2100) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid year');
    }
    year = Number(yearInput);
  }
  const previousMonth = addMonths(currentMonth, -1);

  // Lazily ensure defaults and current/previous-month invoices exist before reporting.
  await ensureDefaultUnits(ownerObjectId);
  await generateInvoicesForMonth(ownerId, previousMonth);
  await generateInvoicesForMonth(ownerId, currentMonth);

  const trailingMonths = Array.from({ length: 12 }, (_, index) =>
    addMonths(currentMonth, index - 11),
  );
  const yearMonthList = yearMonths(year);
  const allSeriesMonths = [...new Set([...trailingMonths, ...yearMonthList])];

  const [
    currentInvoices,
    previousInvoices,
    allInvoicesForOwner,
    aggregates,
    tenancies,
    units,
    tenants,
    recentPayments,
  ] = await Promise.all([
    RentInvoiceModel.aggregate([
      {
        $lookup: {
          from: 'tenancies',
          localField: 'tenancyId',
          foreignField: '_id',
          as: 'tenancy',
        },
      },
      {
        $unwind: '$tenancy',
      },
      {
        $lookup: {
          from: 'tenants',
          localField: 'tenantId',
          foreignField: '_id',
          as: 'tenant',
        },
      },
      {
        $unwind: '$tenant',
      },
      {
        $match: {
          ownerId: ownerObjectId,
          billingMonth: currentMonth,
          'tenancy.status': 'active',
          'tenant.status': { $ne: 'deleted' },
        },
      },
      {
        $project: {
          tenancy: 0,
          tenant: 0,
        },
      },
    ]),
    RentInvoiceModel.aggregate([
      {
        $lookup: {
          from: 'tenancies',
          localField: 'tenancyId',
          foreignField: '_id',
          as: 'tenancy',
        },
      },
      {
        $unwind: '$tenancy',
      },
      {
        $lookup: {
          from: 'tenants',
          localField: 'tenantId',
          foreignField: '_id',
          as: 'tenant',
        },
      },
      {
        $unwind: '$tenant',
      },
      {
        $match: {
          ownerId: ownerObjectId,
          billingMonth: previousMonth,
          'tenancy.status': 'active',
          'tenant.status': { $ne: 'deleted' },
        },
      },
      {
        $project: {
          tenancy: 0,
          tenant: 0,
        },
      },
    ]),
    RentInvoiceModel.aggregate([
      {
        $lookup: {
          from: 'tenants',
          localField: 'tenantId',
          foreignField: '_id',
          as: 'tenant',
        },
      },
      {
        $unwind: '$tenant',
      },
      {
        $match: {
          ownerId: ownerObjectId,
        },
      },
      {
        $project: {
          tenant: 0,
        },
      },
    ]),
    RentInvoiceModel.aggregate<MonthAggregate>([
      {
        $lookup: {
          from: 'tenants',
          localField: 'tenantId',
          foreignField: '_id',
          as: 'tenant',
        },
      },
      {
        $unwind: '$tenant',
      },
      {
        $match: {
          ownerId: ownerObjectId,
          billingMonth: { $in: allSeriesMonths },
        },
      },
      {
        $group: {
          _id: '$billingMonth',
          expectedPaisa: { $sum: '$expectedPaisa' },
          collectedPaisa: { $sum: '$paidPaisa' },
        },
      },
    ]),
    TenancyModel.find({ ownerId: ownerObjectId, status: 'active' }),
    RentalUnitModel.find({ ownerId: ownerObjectId, isArchived: false }),
    TenantModel.find({ ownerId: ownerObjectId }),
    PaymentModel.aggregate([
      {
        $sort: { createdAt: -1 },
      },
      {
        $limit: 6,
      },
    ]),
  ]);

  const currentDtos = currentInvoices.map((invoice) => toInvoiceDto(invoice));
  const expectedPaisa = currentDtos.reduce((sum, item) => sum + item.expectedPaisa, 0);
  const collectedPaisa = currentDtos.reduce((sum, item) => sum + item.paidPaisa, 0);
  const outstandingPaisa = currentDtos.reduce((sum, item) => sum + item.balancePaisa, 0);

  const previousMonthOutstandingPaisa = previousInvoices.reduce(
    (sum, invoice) => sum + invoiceBalancePaisa(invoice),
    0,
  );

  const overdueInvoices = allInvoicesForOwner
    .map((invoice) => toInvoiceDto(invoice))
    .filter((invoice) => invoice.status === 'overdue');
  const overdueAmountPaisa = overdueInvoices.reduce((sum, invoice) => sum + invoice.balancePaisa, 0);

  const occupiedUnitIds = new Set(tenancies.map((tenancy) => tenancy.unitId.toString()));
  const occupiedUnits = units.filter((unit) => occupiedUnitIds.has(unit._id.toString())).length;
  const vacantUnits = Math.max(0, units.length - occupiedUnits);
  const monthlyRentRollPaisa = tenancies.reduce((sum, tenancy) => sum + tenancy.monthlyRentPaisa, 0);

  const tenantMap = new Map(
    tenants.map((tenant) => [tenant._id.toString(), tenant]),
  );
  const activeTenantMap = new Map(
    tenants.filter(t => t.status !== 'deleted').map((tenant) => [tenant._id.toString(), tenant]),
  );
  const unitMap = new Map(units.map((unit) => [unit._id.toString(), unit]));

  const yearlyIncomeSeries = applyAggregates(emptyMonthSeries(yearMonthList), aggregates);
  const trailingSeries = applyAggregates(emptyMonthSeries(trailingMonths), aggregates);

  const invoiceViews = allInvoicesForOwner.map((invoice) => toInvoiceDto(invoice));

  const upcomingDueDates = invoiceViews
    .filter((invoice) => invoice.balancePaisa > 0 && utcToDateOnly(invoice.dueDate) >= today)
    .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())
    .slice(0, 8)
    .map((invoice) => ({
      invoiceId: invoice.id,
      tenancyId: invoice.tenancyId,
      tenantName: activeTenantMap.get(invoice.tenantId.toString())?.fullName ?? 'Unknown tenant',
      unitName: unitMap.get(invoice.unitId.toString())?.name ?? 'Unknown unit',
      unitNumber: unitMap.get(invoice.unitId.toString())?.unitNumber ?? '',
      billingMonth: invoice.billingMonth,
      dueDate: invoice.dueDate,
      balancePaisa: invoice.balancePaisa,
      status: invoice.status,
    }));

  // Outstanding per tenant across all unpaid invoices (current and earlier months).
  const unpaidByTenancy = new Map<
    string,
    {
      tenancyId: string;
      tenantId: string;
      tenantName: string;
      tenantPhone: string;
      unitName: string;
      unitNumber: string;
      totalOutstandingPaisa: number;
      unpaidMonths: string[];
      earliestDueDate: Date;
      hasOverdue: boolean;
    }
  >();
  for (const invoice of invoiceViews) {
    if (invoice.balancePaisa <= 0 || invoice.billingMonth > currentMonth) continue;
    const key = invoice.tenancyId;
    const tenant = activeTenantMap.get(invoice.tenantId.toString());
    const unit = unitMap.get(invoice.unitId.toString());
    const existing = unpaidByTenancy.get(key);
    if (existing) {
      existing.totalOutstandingPaisa += invoice.balancePaisa;
      existing.unpaidMonths.push(invoice.billingMonth);
      existing.hasOverdue = existing.hasOverdue || invoice.status === 'overdue';
      if (invoice.dueDate < existing.earliestDueDate) existing.earliestDueDate = invoice.dueDate;
    } else {
      unpaidByTenancy.set(key, {
        tenancyId: key,
        tenantId: invoice.tenantId,
        tenantName: tenant?.fullName ?? 'Unknown tenant',
        tenantPhone: tenant?.phone ?? '',
        unitName: unit?.name ?? 'Unknown unit',
        unitNumber: unit?.unitNumber ?? '',
        totalOutstandingPaisa: invoice.balancePaisa,
        unpaidMonths: [invoice.billingMonth],
        earliestDueDate: invoice.dueDate,
        hasOverdue: invoice.status === 'overdue',
      });
    }
  }
  const unpaidTenants = [...unpaidByTenancy.values()]
    .sort((a, b) => b.totalOutstandingPaisa - a.totalOutstandingPaisa)
    .slice(0, 10)
    .map((item) => ({
      ...item,
      unpaidMonths: item.unpaidMonths.sort(),
      earliestDueDate: item.earliestDueDate,
    }));

  const recentPaymentViews = recentPayments.map((payment) => {
    const tenant = tenantMap.get(payment.tenantId.toString());
    const unit = unitMap.get(payment.unitId.toString());
    return {
      id: payment._id.toString(),
      receiptNumber: payment.receiptNumber,
      tenancyId: payment.tenancyId.toString(),
      tenantName: tenant?.fullName ?? 'Unknown tenant',
      unitName: unit?.name ?? 'Unknown unit',
      amountPaisa: payment.amountPaisa,
      paidAt: payment.paidAt,
      method: payment.method,
      status: payment.reversedAt ? ('reversed' as const) : ('active' as const),
    };
  });

  return {
    currentMonth,
    today,
    year,
    current: {
      expectedPaisa,
      collectedPaisa,
      outstandingPaisa,
      collectionRate: percentage(collectedPaisa, expectedPaisa),
      invoiceCount: currentDtos.length,
      paidCount: currentDtos.filter((item) => item.status === 'paid').length,
      partialCount: currentDtos.filter((item) => item.status === 'partial').length,
      pendingCount: currentDtos.filter((item) => item.status === 'pending').length,
      overdueCount: currentDtos.filter((item) => item.status === 'overdue').length,
    },
    previousMonthOutstandingPaisa,
    overdueCount: overdueInvoices.length,
    overdueAmountPaisa,
    activeTenants: tenancies.length,
    occupiedUnits,
    vacantUnits,
    totalUnits: units.length,
    monthlyRentRollPaisa,
    yearlyIncome: {
      year,
      months: yearlyIncomeSeries,
      totals: seriesTotals(yearlyIncomeSeries),
    },
    trailing12Months: trailingSeries,
    upcomingDueDates,
    upcomingIncreases: [] as Array<{
      id: string;
      tenancyId: string;
      tenantName: string;
      unitName: string;
      nextEffectiveDate: string;
      newRentPaisa: number;
      frequency: string;
    }>,
    recentPayments: recentPaymentViews,
    unpaidTenants,
    windowEnd: addDaysDateOnly(today, 30),
  };
}

export type DashboardData = Awaited<ReturnType<typeof getDashboard>>;
