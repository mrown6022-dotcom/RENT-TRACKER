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
import { addMonths, currentMonthKarachi } from '../src/utils/dates.js';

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
    device: { id: 'rent-owner-device', name: 'Test Browser' },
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

async function generate(month: string) {
  const res = await request(app)
    .post('/api/v1/rent-invoices/generate')
    .set(auth())
    .send({ billingMonth: month });
  expect(res.status).toBe(200);
  return res.body.data as { created: number; existing: number };
}

async function listInvoices(query: string) {
  const res = await request(app).get(`/api/v1/rent-invoices?${query}`).set(auth());
  expect(res.status).toBe(200);
  return res.body.data as {
    invoices: Array<{
      id: string;
      billingMonth: string;
      expectedPaisa: number;
      paidPaisa: number;
      balancePaisa: number;
      status: string;
      adjustmentReason: string;
      allocations: Array<{ paymentId: string; amountPaisa: number; receiptNumber: string }>;
    }>;
    totals: { expectedPaisa: number; collectedPaisa: number; outstandingPaisa: number; collectionRate: number | null };
  };
}

async function pay(body: Record<string, unknown>, expectedStatus = 201) {
  const res = await request(app)
    .post('/api/v1/payments')
    .set(auth())
    .send({ tenancyId, paidAt: '2026-01-03', method: 'cash', ...body });
  expect(res.status).toBe(expectedStatus);
  return res.body;
}

describe('monthly rent invoices', () => {
  it('generates idempotent invoices, rejects duplicates, and derives overdue/pending states', async () => {
    await setupTenancy();
    const current = currentMonthKarachi();
    const past = addMonths(current, -2);
    const future = addMonths(current, 1);

    const first = await generate(past);
    expect(first.created).toBe(1);
    const second = await generate(past);
    expect(second.created).toBe(0);
    expect(second.existing).toBe(1);

    const overdueView = await listInvoices(`month=${past}`);
    expect(overdueView.invoices).toHaveLength(1);
    expect(overdueView.invoices[0]).toMatchObject({
      billingMonth: past,
      expectedPaisa: RENT,
      balancePaisa: RENT,
      status: 'overdue',
    });
    expect(overdueView.totals.outstandingPaisa).toBe(RENT);

    const duplicate = await request(app)
      .post('/api/v1/rent-invoices')
      .set(auth())
      .send({ tenancyId, billingMonth: past });
    expect(duplicate.status).toBe(409);

    const futureInvoice = await request(app)
      .post('/api/v1/rent-invoices')
      .set(auth())
      .send({ tenancyId, billingMonth: future });
    expect(futureInvoice.status).toBe(201);
    const futureView = await listInvoices(`month=${future}`);
    expect(futureView.invoices[0]?.status).toBe('pending');

    const outside = await request(app)
      .post('/api/v1/rent-invoices')
      .set(auth())
      .send({ tenancyId, billingMonth: '2019-12' });
    expect(outside.status).toBe(400);
  });

  it('updates paid amount and status after full and partial payments', async () => {
    await setupTenancy();
    const current = currentMonthKarachi();
    const future = addMonths(current, 1);
    await generate(future);

    const partial = await pay({ amountPaisa: 2_000_000, billingMonth: future });
    expect(partial.data).toMatchObject({
      amountPaisa: 2_000_000,
      allocatedPaisa: 2_000_000,
      unallocatedPaisa: 0,
      status: 'active',
    });
    expect(partial.data.allocations[0]).toMatchObject({ billingMonth: future, amountPaisa: 2_000_000 });

    let view = await listInvoices(`month=${future}`);
    expect(view.invoices[0]).toMatchObject({ paidPaisa: 2_000_000, balancePaisa: 3_000_000, status: 'partial' });

    const rest = await pay({ amountPaisa: 3_000_000, billingMonth: future, method: 'bank_transfer' });
    expect(rest.data.allocations[0]).toMatchObject({ billingMonth: future, amountPaisa: 3_000_000 });

    view = await listInvoices(`month=${future}`);
    expect(view.invoices[0]).toMatchObject({ paidPaisa: RENT, balancePaisa: 0, status: 'paid' });
    expect(view.totals.collectionRate).toBe(100);

    const overAllocate = await request(app)
      .post(`/api/v1/payments/${rest.data.id}/allocate`)
      .set(auth())
      .send({ billingMonth: future });
    expect(overAllocate.status).toBe(400);
  });

  it('supports invoice adjustments only with a reason and not below collected rent', async () => {
    await setupTenancy();
    const future = addMonths(currentMonthKarachi(), 1);
    const created = await request(app)
      .post('/api/v1/rent-invoices')
      .set(auth())
      .send({ tenancyId, billingMonth: future });
    expect(created.status).toBe(201);
    const invoiceId = created.body.data.id as string;

    const noReason = await request(app)
      .patch(`/api/v1/rent-invoices/${invoiceId}/adjust`)
      .set(auth())
      .send({ expectedPaisa: 4_500_000, reason: '' });
    expect(noReason.status).toBe(400);

    const adjusted = await request(app)
      .patch(`/api/v1/rent-invoices/${invoiceId}/adjust`)
      .set(auth())
      .send({ expectedPaisa: 4_500_000, reason: 'Agreed discount for repairs' });
    expect(adjusted.status).toBe(200);
    expect(adjusted.body.data).toMatchObject({
      expectedPaisa: 4_500_000,
      adjustmentReason: 'Agreed discount for repairs',
    });

    await pay({ amountPaisa: 4_500_000, billingMonth: future });
    const belowPaid = await request(app)
      .patch(`/api/v1/rent-invoices/${invoiceId}/adjust`)
      .set(auth())
      .send({ expectedPaisa: 4_000_000, reason: 'Too low' });
    expect(belowPaid.status).toBe(400);
  });
});

describe('payments, allocations, credits and corrections', () => {
  it('keeps overpayment as unallocated credit and lets it be allocated later', async () => {
    await setupTenancy();
    const current = currentMonthKarachi();
    const future = addMonths(current, 1);
    const later = addMonths(current, 2);
    await generate(future);

    const payment = await pay({ amountPaisa: 6_000_000, billingMonth: future, notes: 'Advance' });
    expect(payment.data).toMatchObject({
      allocatedPaisa: 5_000_000,
      unallocatedPaisa: 1_000_000,
    });
    expect(payment.data.receiptNumber).toMatch(/^ROMA-R-\d{6}$/);

    const insufficient = await request(app)
      .post(`/api/v1/payments/${payment.data.id}/allocate`)
      .set(auth())
      .send({ billingMonth: later, amountPaisa: 2_000_000 });
    expect(insufficient.status).toBe(400);

    const allocated = await request(app)
      .post(`/api/v1/payments/${payment.data.id}/allocate`)
      .set(auth())
      .send({ billingMonth: later, amountPaisa: 1_000_000 });
    expect(allocated.status).toBe(200);
    expect(allocated.body.data).toMatchObject({ allocatedPaisa: 6_000_000, unallocatedPaisa: 0 });
    expect(allocated.body.data.allocations).toHaveLength(2);

    const laterView = await listInvoices(`month=${later}`);
    expect(laterView.invoices[0]).toMatchObject({ paidPaisa: 1_000_000, status: 'partial' });

    const again = await request(app)
      .post(`/api/v1/payments/${payment.data.id}/allocate`)
      .set(auth())
      .send({ billingMonth: later });
    expect(again.status).toBe(400);
  });

  it('allocates without a month to the oldest unpaid invoice first', async () => {
    await setupTenancy();
    const oldest = addMonths(currentMonthKarachi(), -3);
    const older = addMonths(currentMonthKarachi(), -2);
    await generate(oldest);
    await generate(older);
    const payment = await pay({ amountPaisa: 7_000_000 });
    expect(payment.data.allocations.map((a: { billingMonth: string }) => a.billingMonth)).toEqual([
      oldest,
      older,
    ]);
    expect(payment.data.allocations.map((a: { amountPaisa: number }) => a.amountPaisa)).toEqual([
      RENT,
      2_000_000,
    ]);
    expect(payment.data.unallocatedPaisa).toBe(0);
    const olderView = await listInvoices(`month=${older}`);
    expect(olderView.invoices[0]).toMatchObject({ paidPaisa: 2_000_000, balancePaisa: 3_000_000 });
  });

  it('deallocates with a reason and restores the invoice balance', async () => {
    await setupTenancy();
    const future = addMonths(currentMonthKarachi(), 1);
    await generate(future);
    const payment = await pay({ amountPaisa: RENT, billingMonth: future });
    const allocationId = payment.data.allocations[0].id as string;

    const removed = await request(app)
      .post(`/api/v1/payments/${payment.data.id}/allocations/${allocationId}/remove`)
      .set(auth())
      .send({ reason: 'Applied to the wrong month' });
    expect(removed.status).toBe(200);
    expect(removed.body.data).toMatchObject({ allocatedPaisa: 0, unallocatedPaisa: RENT });
    expect(removed.body.data.allocations[0].status).toBe('reversed');

    const view = await listInvoices(`month=${future}`);
    expect(view.invoices[0]).toMatchObject({ paidPaisa: 0, status: 'pending' });
    const paymentModel = await PaymentModel.findById(payment.data.id);
    expect(paymentModel?.history.some((entry) => entry.action === 'deallocation')).toBe(true);
  });

  it('corrects a payment with an audit trail and rejects amounts below allocated funds', async () => {
    await setupTenancy();
    const future = addMonths(currentMonthKarachi(), 1);
    await generate(future);
    const payment = await pay({ amountPaisa: RENT, billingMonth: future, method: 'cash' });

    const noReason = await request(app)
      .patch(`/api/v1/payments/${payment.data.id}`)
      .set(auth())
      .send({ method: 'bank_transfer', reason: '' });
    expect(noReason.status).toBe(400);

    const tooLow = await request(app)
      .patch(`/api/v1/payments/${payment.data.id}`)
      .set(auth())
      .send({ amountPaisa: 1_000_000, reason: 'Typo' });
    expect(tooLow.status).toBe(400);

    const corrected = await request(app)
      .patch(`/api/v1/payments/${payment.data.id}`)
      .set(auth())
      .send({
        amountPaisa: 6_000_000,
        method: 'bank_transfer',
        reference: 'TX-123',
        notes: 'Split transfer',
        reason: 'Bank transfer confirmed',
      });
    expect(corrected.status).toBe(200);
    expect(corrected.body.data).toMatchObject({
      amountPaisa: 6_000_000,
      method: 'bank_transfer',
      reference: 'TX-123',
      unallocatedPaisa: 1_000_000,
    });
    expect(corrected.body.data.history.at(-1)).toMatchObject({
      action: 'corrected',
      reason: 'Bank transfer confirmed',
    });
    expect(corrected.body.data.history.at(-1).before.amountPaisa).toBe(RENT);
    expect(corrected.body.data.history.at(-1).after.amountPaisa).toBe(6_000_000);
  });

  it('refunds only unallocated credit and records refund history', async () => {
    await setupTenancy();
    const future = addMonths(currentMonthKarachi(), 1);
    await generate(future);
    const payment = await pay({ amountPaisa: 6_000_000, billingMonth: future });

    const tooMuch = await request(app)
      .post(`/api/v1/payments/${payment.data.id}/refund`)
      .set(auth())
      .send({ amountPaisa: 2_000_000, reason: 'Overpaid' });
    expect(tooMuch.status).toBe(400);

    const partialRefund = await request(app)
      .post(`/api/v1/payments/${payment.data.id}/refund`)
      .set(auth())
      .send({ amountPaisa: 400_000, reason: 'Overpaid in cash', date: '2026-01-04' });
    expect(partialRefund.status).toBe(200);
    expect(partialRefund.body.data).toMatchObject({
      refundedPaisa: 400_000,
      unallocatedPaisa: 600_000,
    });
    expect(partialRefund.body.data.refunds).toHaveLength(1);
    expect(partialRefund.body.data.refunds[0]).toMatchObject({
      amountPaisa: 400_000,
      reason: 'Overpaid in cash',
    });
    expect(partialRefund.body.data.history.some((entry: { action: string }) => entry.action === 'refunded')).toBe(true);

    const remaining = await request(app)
      .post(`/api/v1/payments/${payment.data.id}/refund`)
      .set(auth())
      .send({ amountPaisa: 600_000, reason: 'Return the rest' });
    expect(remaining.status).toBe(200);
    expect(remaining.body.data).toMatchObject({ refundedPaisa: 1_000_000, unallocatedPaisa: 0 });
  });

  it('reverses a payment, releases allocations and recalculates the invoice', async () => {
    await setupTenancy();
    const future = addMonths(currentMonthKarachi(), 1);
    await generate(future);
    const payment = await pay({ amountPaisa: RENT, billingMonth: future });

    const reversed = await request(app)
      .post(`/api/v1/payments/${payment.data.id}/reverse`)
      .set(auth())
      .send({ reason: 'Cheque bounced' });
    expect(reversed.status).toBe(200);
    expect(reversed.body.data).toMatchObject({
      status: 'reversed',
      allocatedPaisa: 0,
      unallocatedPaisa: 0,
      reversalReason: 'Cheque bounced',
    });
    expect(reversed.body.data.allocations[0].status).toBe('reversed');
    expect(reversed.body.data.history.at(-1)).toMatchObject({ action: 'reversed', reason: 'Cheque bounced' });

    const view = await listInvoices(`month=${future}`);
    expect(view.invoices[0]).toMatchObject({ paidPaisa: 0, balancePaisa: RENT, status: 'pending' });

    const reverseAgain = await request(app)
      .post(`/api/v1/payments/${payment.data.id}/reverse`)
      .set(auth())
      .send({ reason: 'Again' });
    expect(reverseAgain.status).toBe(409);

    const allocate = await request(app)
      .post(`/api/v1/payments/${payment.data.id}/allocate`)
      .set(auth())
      .send({ billingMonth: future });
    expect(allocate.status).toBe(409);

    const correct = await request(app)
      .patch(`/api/v1/payments/${payment.data.id}`)
      .set(auth())
      .send({ notes: 'Nope', reason: 'Should fail' });
    expect(correct.status).toBe(409);
  });

  it('lists payments with filters and returns a PDF receipt', async () => {
    await setupTenancy();
    const future = addMonths(currentMonthKarachi(), 1);
    await generate(future);
    const payment = await pay({ amountPaisa: 6_000_000, billingMonth: future, method: 'easypaisa', reference: 'EP-42' });

    const list = await request(app).get(`/api/v1/payments?tenancyId=${tenancyId}&method=easypaisa`).set(auth());
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0]).toMatchObject({ receiptNumber: payment.data.receiptNumber, tenantName: 'Bilal Ahmed' });

    const none = await request(app).get('/api/v1/payments?method=cheque').set(auth());
    expect(none.body.data).toHaveLength(0);

    const receipt = await request(app)
      .get(`/api/v1/payments/${payment.data.id}/receipt`)
      .set(auth())
      .buffer(true)
      .parse((res, callback) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => callback(null, Buffer.concat(chunks)));
      });
    expect(receipt.status).toBe(200);
    expect(receipt.headers['content-type']).toContain('application/pdf');
    expect(receipt.headers['content-disposition']).toContain(`${payment.data.receiptNumber}.pdf`);
    expect(Buffer.isBuffer(receipt.body)).toBe(true);
    expect((receipt.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
    expect((receipt.body as Buffer).length).toBeGreaterThan(1000);

    const invoiceDetails = await request(app).get(`/api/v1/rent-invoices/${payment.data.allocations[0].invoiceId}`).set(auth());
    expect(invoiceDetails.status).toBe(200);
    expect(invoiceDetails.body.data.allocations[0]).toMatchObject({
      receiptNumber: payment.data.receiptNumber,
      amountPaisa: RENT,
    });
    expect(tenantId).toBeTruthy();
  });
});
