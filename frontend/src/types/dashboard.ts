import type { InvoiceStatus, PaymentMethod } from './rental';

export interface DashboardMonthPoint {
  month: string;
  expectedPaisa: number;
  collectedPaisa: number;
  outstandingPaisa: number;
}

export interface DashboardUpcomingDue {
  invoiceId: string;
  tenancyId: string;
  tenantName: string;
  unitName: string;
  unitNumber: string;
  billingMonth: string;
  dueDate: string;
  balancePaisa: number;
  status: InvoiceStatus;
}

export interface DashboardUpcomingIncrease {
  id: string;
  tenancyId: string;
  tenantName: string;
  unitName: string;
  nextEffectiveDate: string;
  newRentPaisa: number;
  frequency: string;
}

export interface DashboardRecentPayment {
  id: string;
  receiptNumber: string;
  tenancyId: string;
  tenantName: string;
  unitName: string;
  amountPaisa: number;
  paidAt: string;
  method: PaymentMethod;
  status: 'active' | 'reversed';
}

export interface DashboardUnpaidTenant {
  tenancyId: string;
  tenantId: string;
  tenantName: string;
  tenantPhone: string;
  unitName: string;
  unitNumber: string;
  totalOutstandingPaisa: number;
  unpaidMonths: string[];
  earliestDueDate: string;
  hasOverdue: boolean;
}

export interface DashboardData {
  currentMonth: string;
  today: string;
  year: number;
  current: {
    expectedPaisa: number;
    collectedPaisa: number;
    outstandingPaisa: number;
    collectionRate: number | null;
    invoiceCount: number;
    paidCount: number;
    partialCount: number;
    pendingCount: number;
    overdueCount: number;
  };
  previousMonthOutstandingPaisa: number;
  overdueCount: number;
  overdueAmountPaisa: number;
  activeTenants: number;
  occupiedUnits: number;
  vacantUnits: number;
  totalUnits: number;
  monthlyRentRollPaisa: number;
  yearlyIncome: {
    year: number;
    months: DashboardMonthPoint[];
    totals: {
      expectedPaisa: number;
      collectedPaisa: number;
      outstandingPaisa: number;
      collectionRate: number | null;
    };
  };
  trailing12Months: DashboardMonthPoint[];
  upcomingDueDates: DashboardUpcomingDue[];
  upcomingIncreases: DashboardUpcomingIncrease[];
  recentPayments: DashboardRecentPayment[];
  unpaidTenants: DashboardUnpaidTenant[];
  windowEnd: string;
}
