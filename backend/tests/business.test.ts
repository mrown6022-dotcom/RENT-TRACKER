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
import { PropertyModel } from '../src/modules/property/property.model.js';
import { TenancyModel } from '../src/modules/tenancies/tenancy.model.js';
import { TenantModel } from '../src/modules/tenants/tenant.model.js';
import { RentalUnitModel } from '../src/modules/units/unit.model.js';

const SETUP_TOKEN = process.env.SETUP_TOKEN ?? '';
let token = '';
let ownerId = '';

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
    name: 'Business Owner',
    email: 'business@roma.test',
    password: 'StrongPass123',
    setupToken: SETUP_TOKEN,
    device: { id: 'business-owner-device', name: 'Test Browser' },
  });
  expect(res.status).toBe(201);
  token = res.body.data.accessToken as string;
  ownerId = res.body.data.owner.id as string;
});

beforeEach(async () => {
  await Promise.all([
    PropertyModel.deleteMany({}),
    RentalUnitModel.deleteMany({}),
    TenantModel.deleteMany({}),
    TenancyModel.deleteMany({}),
    RentHistoryModel.deleteMany({}),
    DepositModel.deleteMany({}),
    AuditLogModel.deleteMany({}),
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
});

async function getUnits() {
  const res = await request(app).get('/api/v1/units').set(auth());
  expect(res.status).toBe(200);
  return res.body.data as Array<{ id: string; name: string; unitNumber: string; occupied: boolean }>;
}

describe('property and rental units', () => {
  it('creates the default property and seeds ground + first floor units', async () => {
    const property = await request(app).get('/api/v1/property').set(auth());
    expect(property.status).toBe(200);
    expect(property.body.data.name).toBe('My House');

    const updated = await request(app)
      .put('/api/v1/property')
      .set(auth())
      .send({ name: 'Green House', address: 'Lahore' });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({ name: 'Green House', address: 'Lahore' });

    const units = await getUnits();
    expect(units).toHaveLength(2);
    expect(units.map((unit) => unit.name)).toEqual(['Ground floor', 'First floor']);
    expect(units.every((unit) => !unit.occupied)).toBe(true);
  });

  it('adds, edits, rejects duplicate numbers, archives and restores units', async () => {
    const created = await request(app).post('/api/v1/units').set(auth()).send({
      name: 'Annex room',
      unitNumber: 'ANX-01',
      floor: 'other',
      monthlyRentPaisa: 2_500_000,
      dueDay: 7,
    });
    expect(created.status).toBe(201);
    const unitId = created.body.data.id as string;
    expect((await getUnits()).length).toBe(3);

    const duplicate = await request(app)
      .post('/api/v1/units')
      .set(auth())
      .send({ name: 'Duplicate', unitNumber: 'ANX-01' });
    expect(duplicate.status).toBe(409);

    const edited = await request(app)
      .patch(`/api/v1/units/${unitId}`)
      .set(auth())
      .send({ notes: 'Newly renovated' });
    expect(edited.status).toBe(200);
    expect(edited.body.data.notes).toBe('Newly renovated');

    const archived = await request(app).delete(`/api/v1/units/${unitId}`).set(auth());
    expect(archived.status).toBe(200);
    expect((await getUnits()).some((unit) => unit.id === unitId)).toBe(false);
    const withArchived = await request(app)
      .get('/api/v1/units?includeArchived=true')
      .set(auth());
    expect(withArchived.body.data.some((unit: { id: string }) => unit.id === unitId)).toBe(true);

    const restored = await request(app).post(`/api/v1/units/${unitId}/restore`).set(auth());
    expect(restored.status).toBe(200);
    expect(restored.body.data.isArchived).toBe(false);
  });
});

describe('tenants and tenancies', () => {
  it('adds a tenant, occupies the unit, blocks double assignment, and preserves history on archive', async () => {
    const units = await getUnits();
    const ground = units[0];
    const first = units[1];
    if (!ground || !first) throw new Error('default units missing');

    const created = await request(app).post('/api/v1/tenants').set(auth()).send({
      fullName: 'Ali Raza',
      phone: '03001234567',
      cnic: '35202-1234567-1',
      unitId: ground.id,
      monthlyRentPaisa: 4_000_000,
      moveInDate: '2026-01-05',
      leaseStartDate: '2026-01-05',
      leaseEndDate: '2026-12-31',
      securityDepositPaisa: 8_000_000,
    });
    expect(created.status).toBe(201);
    expect(created.body.data.currentTenancy).toMatchObject({
      unitId: ground.id,
      monthlyRentPaisa: 4_000_000,
      status: 'active',
    });
    const tenantId = created.body.data.tenant.id as string;
    const tenancyId = created.body.data.currentTenancy.id as string;

    const unitsAfter = await getUnits();
    expect(unitsAfter.find((unit) => unit.id === ground.id)?.occupied).toBe(true);

    const conflict = await request(app).post('/api/v1/tenants').set(auth()).send({
      fullName: 'Second Tenant',
      phone: '03007654321',
      unitId: ground.id,
      monthlyRentPaisa: 4_500_000,
      moveInDate: '2026-02-01',
    });
    expect(conflict.status).toBe(409);
    expect(conflict.body.error.code).toBe('UNIT_OCCUPIED');
    expect(await TenantModel.countDocuments({ fullName: 'Second Tenant' })).toBe(0);

    const profile = await request(app).get(`/api/v1/tenants/${tenantId}`).set(auth());
    expect(profile.status).toBe(200);
    expect(profile.body.data.tenancyHistory).toHaveLength(1);

    const deposit = await DepositModel.findOne({ tenancyId, ownerId });
    expect(deposit?.balancePaisa).toBe(8_000_000);

    const archived = await request(app)
      .post(`/api/v1/tenants/${tenantId}/archive`)
      .set(auth())
      .send({ moveOutDate: '2026-11-30', reason: 'Relocated' });
    expect(archived.status).toBe(200);
    expect(archived.body.data).toMatchObject({ archived: true, tenancyEnded: true });

    const profileAfter = await request(app).get(`/api/v1/tenants/${tenantId}`).set(auth());
    expect(profileAfter.body.data.tenant.status).toBe('archived');
    expect(profileAfter.body.data.tenancyHistory).toHaveLength(1);
    expect(profileAfter.body.data.tenancyHistory[0].status).toBe('ended');
    expect(profileAfter.body.data.currentTenancy).toBeNull();

    const unitsVacant = await getUnits();
    expect(unitsVacant.find((unit) => unit.id === ground.id)?.occupied).toBe(false);

    const reassigned = await request(app).post('/api/v1/tenancies').set(auth()).send({
      tenantId,
      unitId: first.id,
      monthlyRentPaisa: 4_200_000,
      moveInDate: '2026-12-05',
    });
    expect(reassigned.status).toBe(201);
    expect(reassigned.body.data.tenantName).toBe('Ali Raza');
    expect(reassigned.body.data.unitName).toBe('First floor');

    const activeTenants = await request(app).get('/api/v1/tenants?status=active').set(auth());
    expect(activeTenants.body.data).toHaveLength(1);
  });

  it('renews a tenancy with a rent increase and records rent history', async () => {
    const units = await getUnits();
    const ground = units[0];
    if (!ground) throw new Error('default unit missing');
    const created = await request(app).post('/api/v1/tenants').set(auth()).send({
      fullName: 'Sara Khan',
      phone: '03219998887',
      unitId: ground.id,
      monthlyRentPaisa: 4_000_000,
      moveInDate: '2026-01-01',
      leaseEndDate: '2026-12-31',
    });
    expect(created.status).toBe(201);
    const tenancyId = created.body.data.currentTenancy.id as string;

    const renewed = await request(app)
      .post(`/api/v1/tenancies/${tenancyId}/renew`)
      .set(auth())
      .send({ leaseEndDate: '2027-12-31', newMonthlyRentPaisa: 4_400_000, notes: 'Annual renewal' });
    expect(renewed.status).toBe(200);
    expect(renewed.body.data.monthlyRentPaisa).toBe(4_400_000);
    expect(renewed.body.data.renewalHistory).toHaveLength(1);

    const history = await RentHistoryModel.find({ tenancyId }).sort({ effectiveDate: 1 });
    expect(history.map((item) => item.newRentPaisa)).toEqual([4_000_000, 4_400_000]);
    expect(history[1]?.reason).toBe('renewal');
  });

  it('blocks archiving an occupied unit and validates lease dates', async () => {
    const units = await getUnits();
    const ground = units[0];
    if (!ground) throw new Error('default unit missing');
    const bad = await request(app).post('/api/v1/tenants').set(auth()).send({
      fullName: 'Bad Dates',
      phone: '03001112223',
      unitId: ground.id,
      monthlyRentPaisa: 1_000_000,
      moveInDate: '2026-01-01',
      leaseEndDate: '2025-12-31',
    });
    expect(bad.status).toBe(400);
    const ok = await request(app).post('/api/v1/tenants').set(auth()).send({
      fullName: 'Good Tenant',
      phone: '03001112224',
      unitId: ground.id,
      monthlyRentPaisa: 1_000_000,
      moveInDate: '2026-01-01',
    });
    expect(ok.status).toBe(201);
    const archive = await request(app).delete(`/api/v1/units/${ground.id}`).set(auth());
    expect(archive.status).toBe(409);
    expect(archive.body.error.code).toBe('UNIT_OCCUPIED');
    void ownerId;
  });
});
