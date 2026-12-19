import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { AuditLogModel } from '../src/modules/activity/auditLog.model.js';
import { LoginLogModel } from '../src/modules/auth/loginLog.model.js';
import { OwnerModel } from '../src/modules/auth/owner.model.js';
import { SessionModel } from '../src/modules/auth/session.model.js';
import { DeviceModel } from '../src/modules/devices/device.model.js';
import { LoginRequestModel } from '../src/modules/devices/loginRequest.model.js';
import { DepositModel } from '../src/modules/deposits/deposit.model.js';
import { RentHistoryModel } from '../src/modules/increases/rentHistory.model.js';
import { PaymentAllocationModel } from '../src/modules/payments/paymentAllocation.model.js';
import { PaymentModel } from '../src/modules/payments/payment.model.js';
import { PropertyModel } from '../src/modules/property/property.model.js';
import { RentInvoiceModel } from '../src/modules/rent/rentInvoice.model.js';
import { TenancyModel } from '../src/modules/tenancies/tenancy.model.js';
import { TenantModel } from '../src/modules/tenants/tenant.model.js';
import { RentalUnitModel } from '../src/modules/units/unit.model.js';
import {
  addMonths,
  currentMonthKarachi,
  todayKarachi,
} from '../src/utils/dates.js';

const SETUP_TOKEN = process.env.SETUP_TOKEN ?? '';
const RENT = 5_000_000;
let token = '';
let tenancyId = '';
let tenantId = '';

const auth = () => ({ Authorization: `Bearer ${token}` });

beforeAll(async () => {
  await mongoose.connect(process.env.MONGODB_URI ?? 'mongodb://localhost:27017/roma_test_1');
  await Promise.all([
    OwnerModel.deleteMany({}),
    SessionModel.deleteMany({}),
    DeviceModel.deleteMany({}),
    LoginRequestModel.deleteMany({}),
    LoginLogModel.deleteMany({}),
  ]);
  const res = await request(app).post('/api/v1/auth/register').send({
    name: 'Rent Owner',
    email: 'rent@roma.test',
    password: 'StrongPass123',
    setupToken: SETUP_TOKEN,
    device: { id: 'dashboard-owner-device', name: 'Test Browser' },
  });
  expect(res.status).toBe(201);
  token = res.body.data.accessToken as string;
});

beforeEach(async () => {
  await Promise.all([
    PropertyModel.deleteMany({}),
    RentalUnitModel.deleteMany({}),
    TenantModel.deleteMany({}),
    TenancyModel.deleteMany({}),
    RentHistoryModel.deleteMany({}),
    DepositModel.deleteMany({}),
    RentInvoiceModel.deleteMany({}),
    PaymentModel.deleteMany({}),
    PaymentAllocationModel.deleteMany({}),
    AuditLogModel.deleteMany({}),
  ]);
  tenancyId = '';
  tenantId = '';
});

afterAll(async () => {
  await mongoose.disconnect();
});

async function setupTenancy(): Promise<void> {
  const units = await request(app).get('/api/v1/units').set(auth());
  const unitId = units.body.data[0].id as string;
  const created = await request(app).post('/api/v1/tenants').set(auth()).send({
    fullName: 'Bilal Ahmed',
    phone: '03001234567',
    unitId,
    monthlyRentPaisa: RENT,
    dueDay: 5,
    moveInDate: '2020-01-01',
    securityDepositPaisa: 10_000_000,
  });
  expect(created.status).toBe(201);
  tenancyId = created.body.data.currentTenancy.id as string;
  tenantId = created.body.data.tenant.id as string;
}

async function getDashboard(query = '') {
  const res = await request(app).get(`/api/v1/dashboard${query}`).set(auth());
  return res;
}

interface DashboardResponse {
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
    months: Array<{ month: string; expectedPaisa: number; collectedPaisa: number; outstandingPaisa: number }>;
    totals: {
      expectedPaisa: number;
      collectedPaisa: number;
      outstandingPaisa: number;
      collectionRate: number | null;
    };
  };
  trailing12Months: Array<{
    month: string;
    expectedPaisa: number;
    collectedPaisa: number;
    outstandingPaisa: number;
  }>;
  upcomingDueDates: Array<{
    invoiceId: string;
    tenancyId: string;
    tenantName: string;
    unitName: string;
    billingMonth: string;
    balancePaisa: number;
    status: string;
  }>;
  upcomingIncreases: unknown[];
  recentPayments: Array<{
    id: string;
    receiptNumber: string;
    tenancyId: string;
    tenantName: string;
    unitName: string;
    amountPaisa: number;
    method: string;
    status: 'active' | 'reversed';
  }>;
  unpaidTenants: Array<{
    tenancyId: string;
    tenantId: string;
    tenantName: string;
    unitName: string;
    totalOutstandingPaisa: number;
    unpaidMonths: string[];
  }>;
}

describe('dashboard', () => {
  it('returns a zeroed dashboard for a new owner with lazily created defaults', async () => {
    const res = await getDashboard();
    expect(res.status).toBe(200);
    const data = res.body.data as DashboardResponse;
    const currentMonth = currentMonthKarachi();

    expect(data.currentMonth).toBe(currentMonth);
    expect(data.today).toBe(todayKarachi());
    expect(data.year).toBe(Number(currentMonth.slice(0, 4)));
    expect(data.current).toMatchObject({
      expectedPaisa: 0,
      collectedPaisa: 0,
      outstandingPaisa: 0,
      collectionRate: null,
      invoiceCount: 0,
      paidCount: 0,
      partialCount: 0,
      pendingCount: 0,
      overdueCount: 0,
    });
    expect(data.previousMonthOutstandingPaisa).toBe(0);
    expect(data.overdueCount).toBe(0);
    expect(data.activeTenants).toBe(0);
    expect(data.totalUnits).toBe(2);
    expect(data.occupiedUnits).toBe(0);
    expect(data.vacantUnits).toBe(2);
    expect(data.monthlyRentRollPaisa).toBe(0);
    expect(data.yearlyIncome.year).toBe(Number(currentMonth.slice(0, 4)));
    expect(data.yearlyIncome.months).toHaveLength(12);
    expect(data.yearlyIncome.totals).toEqual({
      expectedPaisa: 0,
      collectedPaisa: 0,
      outstandingPaisa: 0,
      collectionRate: null,
    });
    expect(data.trailing12Months).toHaveLength(12);
    expect(data.trailing12Months[11]?.month).toBe(currentMonth);
    expect(data.upcomingDueDates).toEqual([]);
    expect(data.upcomingIncreases).toEqual([]);
    expect(data.recentPayments).toEqual([]);
    expect(data.unpaidTenants).toEqual([]);
  });

  it('summarises current month rent, income series, unpaid tenants and recent payments', async () => {
    await setupTenancy();
    const currentMonth = currentMonthKarachi();
    const previousMonth = addMonths(currentMonth, -1);
    const year = Number(currentMonth.slice(0, 4));
    const dayOfMonth = Number(todayKarachi().slice(8, 10));

    const initial = await getDashboard();
    expect(initial.status).toBe(200);
    const first = initial.body.data as DashboardResponse;

    expect(first.activeTenants).toBe(1);
    expect(first.occupiedUnits).toBe(1);
    expect(first.vacantUnits).toBe(1);
    expect(first.totalUnits).toBe(2);
    expect(first.monthlyRentRollPaisa).toBe(RENT);
    expect(first.current.expectedPaisa).toBe(RENT);
    expect(first.current.collectedPaisa).toBe(0);
    expect(first.current.outstandingPaisa).toBe(RENT);
    expect(first.current.collectionRate).toBe(0);
    expect(first.current.invoiceCount).toBe(1);
    // Lazily generated previous-month invoice is unpaid.
    expect(first.previousMonthOutstandingPaisa).toBe(RENT);
    // Previous month invoice is overdue; the current one is overdue once due day 5 has passed.
    expect(first.overdueCount).toBe(dayOfMonth > 5 ? 2 : 1);
    expect(first.overdueAmountPaisa).toBe(dayOfMonth > 5 ? 2 * RENT : RENT);
    expect(first.unpaidTenants).toHaveLength(1);
    expect(first.unpaidTenants[0]).toMatchObject({
      tenancyId,
      tenantId,
      tenantName: 'Bilal Ahmed',
      unitName: 'Ground floor',
      totalOutstandingPaisa: 2 * RENT,
      unpaidMonths: [previousMonth, currentMonth],
    });

    const prevPay = await request(app).post('/api/v1/payments').set(auth()).send({
      tenancyId,
      amountPaisa: RENT,
      paidAt: `${previousMonth}-10`,
      method: 'bank_transfer',
      billingMonth: previousMonth,
    });
    expect(prevPay.status).toBe(201);
    const partialPay = await request(app).post('/api/v1/payments').set(auth()).send({
      tenancyId,
      amountPaisa: 2_000_000,
      paidAt: `${currentMonth}-10`,
      method: 'cash',
      billingMonth: currentMonth,
    });
    expect(partialPay.status).toBe(201);

    const res = await getDashboard();
    expect(res.status).toBe(200);
    const data = res.body.data as DashboardResponse;

    expect(data.current.expectedPaisa).toBe(RENT);
    expect(data.current.collectedPaisa).toBe(2_000_000);
    expect(data.current.outstandingPaisa).toBe(3_000_000);
    expect(data.current.collectionRate).toBe(40);
    expect(data.previousMonthOutstandingPaisa).toBe(0);

    expect(data.trailing12Months).toHaveLength(12);
    expect(data.trailing12Months[10]).toMatchObject({
      month: previousMonth,
      expectedPaisa: RENT,
      collectedPaisa: RENT,
      outstandingPaisa: 0,
    });
    expect(data.trailing12Months[11]).toMatchObject({
      month: currentMonth,
      expectedPaisa: RENT,
      collectedPaisa: 2_000_000,
      outstandingPaisa: 3_000_000,
    });

    const january = currentMonth.endsWith('-01');
    expect(data.yearlyIncome.months).toHaveLength(12);
    expect(data.yearlyIncome.totals).toEqual({
      expectedPaisa: january ? RENT : 2 * RENT,
      collectedPaisa: january ? 2_000_000 : 7_000_000,
      outstandingPaisa: january ? 3_000_000 : 3_000_000,
      collectionRate: january ? 40 : 70,
    });

    expect(data.unpaidTenants).toHaveLength(1);
    expect(data.unpaidTenants[0]).toMatchObject({
      tenancyId,
      tenantName: 'Bilal Ahmed',
      totalOutstandingPaisa: 3_000_000,
      unpaidMonths: [currentMonth],
    });

    expect(data.recentPayments).toHaveLength(2);
    expect(data.recentPayments[0]).toMatchObject({
      tenancyId,
      tenantName: 'Bilal Ahmed',
      unitName: 'Ground floor',
      amountPaisa: 2_000_000,
      method: 'cash',
      status: 'active',
    });
    expect(data.recentPayments[1]).toMatchObject({
      amountPaisa: RENT,
      method: 'bank_transfer',
      status: 'active',
    });

    // Selecting another year returns that year's 12-month series.
    const otherYear = await getDashboard(`?year=${year - 1}`);
    expect(otherYear.status).toBe(200);
    const other = otherYear.body.data as DashboardResponse;
    expect(other.yearlyIncome.year).toBe(year - 1);
    expect(other.yearlyIncome.months).toHaveLength(12);
    expect(other.yearlyIncome.totals.expectedPaisa).toBe(0);
  });

  it('excludes reversed payments from collected rent and keeps them in recent activity', async () => {
    await setupTenancy();
    const currentMonth = currentMonthKarachi();
    const pay = await request(app).post('/api/v1/payments').set(auth()).send({
      tenancyId,
      amountPaisa: RENT,
      paidAt: `${currentMonth}-05`,
      method: 'cheque',
      billingMonth: currentMonth,
    });
    expect(pay.status).toBe(201);
    const paymentId = pay.body.data.id as string;

    const reversed = await request(app)
      .post(`/api/v1/payments/${paymentId}/reverse`)
      .set(auth())
      .send({ reason: 'Cheque bounced' });
    expect(reversed.status).toBe(200);

    const res = await getDashboard();
    expect(res.status).toBe(200);
    const data = res.body.data as DashboardResponse;
    expect(data.current.collectedPaisa).toBe(0);
    expect(data.current.outstandingPaisa).toBe(RENT);
    expect(data.current.collectionRate).toBe(0);
    expect(data.recentPayments[0]).toMatchObject({ id: paymentId, status: 'reversed' });
    expect(data.unpaidTenants[0]?.totalOutstandingPaisa).toBeGreaterThanOrEqual(RENT);
  });

  it('rejects an invalid year parameter', async () => {
    const res = await getDashboard('?year=not-a-year');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});
