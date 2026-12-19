import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { LoginLogModel } from '../src/modules/auth/loginLog.model.js';
import { OwnerModel } from '../src/modules/auth/owner.model.js';
import { SessionModel } from '../src/modules/auth/session.model.js';
import { DeviceModel } from '../src/modules/devices/device.model.js';
import { LoginRequestModel } from '../src/modules/devices/loginRequest.model.js';

const SETUP_TOKEN = process.env.SETUP_TOKEN ?? '';
const PASSWORD = 'StrongPass123';
const NEW_PASSWORD = 'EvenStronger456';

const ownerPayload = {
  name: 'Test Owner',
  email: 'owner@roma.test',
  password: PASSWORD,
  setupToken: SETUP_TOKEN,
  device: { id: 'owner-device-0001', name: 'Owner Laptop' },
};

function ownerCookie(res: request.Response): string {
  const header = res.headers['set-cookie'];
  const raw = Array.isArray(header) ? header[0] : header;
  if (!raw) {
    throw new Error('Expected a refresh cookie');
  }
  return raw.split(';')[0] ?? '';
}

interface Registered {
  accessToken: string;
  refreshCookie: string;
  recoveryKey: string;
}

async function registerOwner(): Promise<Registered> {
  const res = await request(app).post('/api/v1/auth/register').send(ownerPayload);
  expect(res.status).toBe(201);
  return {
    accessToken: res.body.data.accessToken as string,
    refreshCookie: ownerCookie(res),
    recoveryKey: res.body.data.recoveryKey as string,
  };
}

async function loginDevice(deviceId: string, name = 'New Phone') {
  return request(app).post('/api/v1/auth/login').send({
    email: ownerPayload.email,
    password: PASSWORD,
    device: { id: deviceId, name },
  });
}

async function approveDevice(ownerAccessToken: string, deviceId: string, name = 'New Phone') {
  const loginRes = await loginDevice(deviceId, name);
  expect(loginRes.status).toBe(202);
  const pendingToken = loginRes.body.data.pendingToken as string;
  const requestId = loginRes.body.data.request.id as string;

  const approveRes = await request(app)
    .post(`/api/v1/device-requests/${requestId}/approve`)
    .set('Authorization', `Bearer ${ownerAccessToken}`);
  expect(approveRes.status).toBe(200);

  const finalLogin = await loginDevice(deviceId, name);
  expect(finalLogin.status).toBe(200);
  return {
    pendingToken,
    requestId,
    accessToken: finalLogin.body.data.accessToken as string,
    refreshCookie: ownerCookie(finalLogin),
  };
}

beforeAll(async () => {
  await mongoose.connect(process.env.MONGODB_URI ?? 'mongodb://localhost:27017/roma_test');
});

beforeEach(async () => {
  await Promise.all([
    OwnerModel.deleteMany({}),
    SessionModel.deleteMany({}),
    DeviceModel.deleteMany({}),
    LoginRequestModel.deleteMany({}),
    LoginLogModel.deleteMany({}),
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
});

describe('owner setup', () => {
  it('reports setup required, rejects a bad setup token, then closes after registration', async () => {
    const statusBefore = await request(app).get('/api/v1/auth/setup-status');
    expect(statusBefore.status).toBe(200);
    expect(statusBefore.body.data.setupRequired).toBe(true);

    const badToken = await request(app)
      .post('/api/v1/auth/register')
      .send({ ...ownerPayload, setupToken: 'x'.repeat(64) });
    expect(badToken.status).toBe(403);
    expect(badToken.body.error.code).toBe('FORBIDDEN');

    const registered = await registerOwner();
    expect(registered.recoveryKey).toMatch(/^[a-f0-9]{64}$/);

    const statusAfter = await request(app).get('/api/v1/auth/setup-status');
    expect(statusAfter.body.data.setupRequired).toBe(false);

    const second = await request(app).post('/api/v1/auth/register').send(ownerPayload);
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('CONFLICT');
  });

  it('rejects invalid registration input with field errors', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ ...ownerPayload, password: 'short', email: 'not-an-email' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.fields.password).toBeDefined();
    expect(res.body.error.fields.email).toBeDefined();
  });
});

describe('authentication and device approval', () => {
  it('keeps a new device pending and denies private routes until approved', async () => {
    const owner = await registerOwner();

    const privateWithoutToken = await request(app).get('/api/v1/owner/me');
    expect(privateWithoutToken.status).toBe(401);

    const loginRes = await loginDevice('new-device-0002');
    expect(loginRes.status).toBe(202);
    expect(loginRes.body.data.status).toBe('pending');
    const { pendingToken, request: pendingRequest } = loginRes.body.data;

    // Pending device has no private access.
    const blocked = await request(app)
      .get('/api/v1/owner/me')
      .set('Authorization', `Bearer ${pendingToken}`);
    expect(blocked.status).toBe(401);

    const pendingStatus = await request(app)
      .get('/api/v1/auth/device-status')
      .set('Authorization', `Bearer ${pendingToken}`);
    expect(pendingStatus.status).toBe(200);
    expect(pendingStatus.body.data.status).toBe('pending');

    const countRes = await request(app)
      .get('/api/v1/device-requests/count')
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(countRes.status).toBe(200);
    expect(countRes.body.data.count).toBe(1);

    const approveRes = await request(app)
      .post(`/api/v1/device-requests/${pendingRequest.id}/approve`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(approveRes.status).toBe(200);

    const approvedStatus = await request(app)
      .get('/api/v1/auth/device-status')
      .set('Authorization', `Bearer ${pendingToken}`);
    expect(approvedStatus.body.data.status).toBe('approved');

    const finalLogin = await loginDevice('new-device-0002');
    expect(finalLogin.status).toBe(200);
    expect(finalLogin.body.data.status).toBe('authenticated');

    const me = await request(app)
      .get('/api/v1/owner/me')
      .set('Authorization', `Bearer ${finalLogin.body.data.accessToken}`);
    expect(me.status).toBe(200);
    expect(me.body.data.email).toBe(ownerPayload.email);
    expect(me.body.data.passwordHash).toBeUndefined();
  });

  it('blocks a rejected device from signing in', async () => {
    const owner = await registerOwner();
    const loginRes = await loginDevice('rejected-device-0003');
    expect(loginRes.status).toBe(202);
    const requestId = loginRes.body.data.request.id as string;

    const rejectRes = await request(app)
      .post(`/api/v1/device-requests/${requestId}/reject`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(rejectRes.status).toBe(200);

    const retry = await loginDevice('rejected-device-0003');
    expect(retry.status).toBe(403);
    expect(retry.body.error.code).toBe('DEVICE_BLOCKED');

    const handledAgain = await request(app)
      .post(`/api/v1/device-requests/${requestId}/approve`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(handledAgain.status).toBe(409);
  });

  it('locks the account after five failed password attempts', async () => {
    await registerOwner();

    for (let attempt = 1; attempt <= 5; attempt += 1) {
      const res = await request(app).post('/api/v1/auth/login').send({
        email: ownerPayload.email,
        password: 'WrongPassword999',
        device: { id: 'locked-device-0004' },
      });
      expect([401, 429]).toContain(res.status);
      if (attempt === 5) {
        expect(res.status).toBe(429);
        expect(res.body.error.code).toBe('ACCOUNT_LOCKED');
      }
    }

    const correctWhileLocked = await loginDevice('locked-device-0004');
    expect(correctWhileLocked.status).toBe(429);
    expect(correctWhileLocked.body.error.code).toBe('ACCOUNT_LOCKED');
  });

  it('revoking a device ends its sessions and blocks future logins', async () => {
    const owner = await registerOwner();
    const other = await approveDevice(owner.accessToken, 'revokable-device-0005');

    const devicesRes = await request(app)
      .get('/api/v1/devices')
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(devicesRes.status).toBe(200);
    const target = (devicesRes.body.data as Array<{ id: string; deviceId: string }>).find(
      (device) => device.deviceId === 'revokable-device-0005',
    );
    expect(target).toBeDefined();

    const revokeRes = await request(app)
      .delete(`/api/v1/devices/${target?.id}`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(revokeRes.status).toBe(200);

    const afterRevoke = await request(app)
      .get('/api/v1/owner/me')
      .set('Authorization', `Bearer ${other.accessToken}`);
    expect(afterRevoke.status).toBe(401);

    const retryLogin = await loginDevice('revokable-device-0005');
    expect(retryLogin.status).toBe(403);
    expect(retryLogin.body.error.code).toBe('DEVICE_BLOCKED');

    const currentDevice = (devicesRes.body.data as Array<{ id: string; current: boolean }>).find(
      (device) => device.current,
    );
    const selfRevoke = await request(app)
      .delete(`/api/v1/devices/${currentDevice?.id}`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(selfRevoke.status).toBe(400);
  });

  it('approving the same request twice is rejected as a conflict', async () => {
    const owner = await registerOwner();
    const loginRes = await loginDevice('conflict-device-0006');
    const requestId = loginRes.body.data.request.id as string;

    const first = await request(app)
      .post(`/api/v1/device-requests/${requestId}/approve`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(first.status).toBe(200);

    const second = await request(app)
      .post(`/api/v1/device-requests/${requestId}/reject`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(second.status).toBe(409);
  });
});

describe('sessions and token rotation', () => {
  it('rotates refresh tokens and revokes all sessions when an old token is reused', async () => {
    const owner = await registerOwner();

    const refreshed = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', owner.refreshCookie);
    expect(refreshed.status).toBe(200);
    const newAccessToken = refreshed.body.data.accessToken as string;

    const reused = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', owner.refreshCookie);
    expect(reused.status).toBe(401);
    expect(reused.body.error.code).toBe('REFRESH_TOKEN_INVALID');

    const afterReuse = await request(app)
      .get('/api/v1/owner/me')
      .set('Authorization', `Bearer ${newAccessToken}`);
    expect(afterReuse.status).toBe(401);
  });

  it('logout revokes the current session', async () => {
    const owner = await registerOwner();

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', owner.refreshCookie);
    expect(logoutRes.status).toBe(200);

    const me = await request(app)
      .get('/api/v1/owner/me')
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(me.status).toBe(401);
  });

  it('changing the password revokes other sessions but keeps the current one', async () => {
    const owner = await registerOwner();

    // Same approved device signs in again -> a second session.
    const secondLogin = await loginDevice(ownerPayload.device.id, ownerPayload.device.name);
    expect(secondLogin.status).toBe(200);
    const secondAccess = secondLogin.body.data.accessToken as string;

    const wrong = await request(app)
      .post('/api/v1/owner/change-password')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ currentPassword: 'WrongPassword999', newPassword: NEW_PASSWORD });
    expect(wrong.status).toBe(400);

    const changed = await request(app)
      .post('/api/v1/owner/change-password')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD });
    expect(changed.status).toBe(200);

    const otherSession = await request(app)
      .get('/api/v1/owner/me')
      .set('Authorization', `Bearer ${secondAccess}`);
    expect(otherSession.status).toBe(401);

    const currentSession = await request(app)
      .get('/api/v1/owner/me')
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(currentSession.status).toBe(200);

    const oldPassword = await request(app).post('/api/v1/auth/login').send({
      email: ownerPayload.email,
      password: PASSWORD,
      device: ownerPayload.device,
    });
    expect(oldPassword.status).toBe(401);
  });

  it('lists and revokes other sessions', async () => {
    const owner = await registerOwner();
    await loginDevice(ownerPayload.device.id, ownerPayload.device.name);

    const listRes = await request(app)
      .get('/api/v1/auth/sessions')
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(2);

    const logoutOthers = await request(app)
      .post('/api/v1/auth/logout-others')
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(logoutOthers.status).toBe(200);
    expect(logoutOthers.body.data.revokedCount).toBe(1);

    const listAfter = await request(app)
      .get('/api/v1/auth/sessions')
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(listAfter.body.data).toHaveLength(1);
    expect(listAfter.body.data[0].current).toBe(true);
  });

  it('does not treat a revoked session refresh as reuse after sign out other sessions', async () => {
    const owner = await registerOwner();

    // Rotate the owner device once so the cookie it holds is a rotated successor.
    const firstRefresh = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', owner.refreshCookie);
    expect(firstRefresh.status).toBe(200);
    const ownerAccess = firstRefresh.body.data.accessToken as string;
    const ownerCookieAfterRotate = ownerCookie(firstRefresh);

    const other = await approveDevice(ownerAccess, 'second-device-0009', 'Second Phone');

    const logoutOthers = await request(app)
      .post('/api/v1/auth/logout-others')
      .set('Authorization', `Bearer ${other.accessToken}`);
    expect(logoutOthers.status).toBe(200);
    expect(logoutOthers.body.data.revokedCount).toBe(1);

    // The signed-out device retries its (explicitly revoked) refresh cookie.
    const staleRefresh = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', ownerCookieAfterRotate);
    expect(staleRefresh.status).toBe(401);
    expect(staleRefresh.body.error.code).toBe('REFRESH_TOKEN_INVALID');

    // The active device that clicked "sign out other sessions" stays signed in.
    const stillActive = await request(app)
      .get('/api/v1/owner/me')
      .set('Authorization', `Bearer ${other.accessToken}`);
    expect(stillActive.status).toBe(200);

    const activeRefresh = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', other.refreshCookie);
    expect(activeRefresh.status).toBe(200);

    const reuseLogs = await LoginLogModel.countDocuments({ event: 'refresh_reuse_detected' });
    expect(reuseLogs).toBe(0);
  });

  it('does not sign out the owner when a revoked device retries its refresh cookie', async () => {
    const owner = await registerOwner();

    const refreshed = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', owner.refreshCookie);
    expect(refreshed.status).toBe(200);
    const ownerAccess = refreshed.body.data.accessToken as string;
    const ownerCookieAfterRotate = ownerCookie(refreshed);

    const other = await approveDevice(ownerAccess, 'revoked-retry-0010', 'Lost Phone');

    const devicesRes = await request(app)
      .get('/api/v1/devices')
      .set('Authorization', `Bearer ${ownerAccess}`);
    const target = (devicesRes.body.data as Array<{ id: string; deviceId: string }>).find(
      (device) => device.deviceId === 'revoked-retry-0010',
    );
    const revokeRes = await request(app)
      .delete(`/api/v1/devices/${target?.id}`)
      .set('Authorization', `Bearer ${ownerAccess}`);
    expect(revokeRes.status).toBe(200);

    // The revoked device retries its stale refresh cookie.
    const staleRefresh = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', other.refreshCookie);
    expect(staleRefresh.status).toBe(401);

    // The approved owner device remains signed in and can still rotate.
    const stillActive = await request(app)
      .get('/api/v1/owner/me')
      .set('Authorization', `Bearer ${ownerAccess}`);
    expect(stillActive.status).toBe(200);

    const activeRefresh = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', ownerCookieAfterRotate);
    expect(activeRefresh.status).toBe(200);

    const reuseLogs = await LoginLogModel.countDocuments({ event: 'refresh_reuse_detected' });
    expect(reuseLogs).toBe(0);
  });
});

describe('account recovery', () => {
  it('rejects a bad recovery key and recovers with a valid one, rotating the key', async () => {
    const owner = await registerOwner();

    const badRecovery = await request(app).post('/api/v1/auth/recover').send({
      email: ownerPayload.email,
      recoveryKey: 'f'.repeat(64),
      newPassword: NEW_PASSWORD,
      device: { id: 'recovery-device-0007', name: 'Recovery Phone' },
    });
    expect(badRecovery.status).toBe(401);
    expect(badRecovery.body.error.code).toBe('RECOVERY_FAILED');

    const recovered = await request(app).post('/api/v1/auth/recover').send({
      email: ownerPayload.email,
      recoveryKey: owner.recoveryKey,
      newPassword: NEW_PASSWORD,
      device: { id: 'recovery-device-0007', name: 'Recovery Phone' },
    });
    expect(recovered.status).toBe(200);
    expect(recovered.body.data.recoveryKey).not.toBe(owner.recoveryKey);
    const newAccessToken = recovered.body.data.accessToken as string;

    // Old session and old device are revoked.
    const oldSession = await request(app)
      .get('/api/v1/owner/me')
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(oldSession.status).toBe(401);

    const oldDeviceLogin = await request(app).post('/api/v1/auth/login').send({
      email: ownerPayload.email,
      password: NEW_PASSWORD,
      device: ownerPayload.device,
    });
    expect(oldDeviceLogin.status).toBe(403);
    expect(oldDeviceLogin.body.error.code).toBe('DEVICE_BLOCKED');

    // New recovery device works and can access private routes.
    const me = await request(app)
      .get('/api/v1/owner/me')
      .set('Authorization', `Bearer ${newAccessToken}`);
    expect(me.status).toBe(200);

    // Old recovery key no longer works; the rotated key does.
    const reusedKey = await request(app).post('/api/v1/auth/recover').send({
      email: ownerPayload.email,
      recoveryKey: owner.recoveryKey,
      newPassword: PASSWORD,
      device: { id: 'recovery-device-0008' },
    });
    expect(reusedKey.status).toBe(401);
  });

  it('rotates the recovery key from account settings when the password is confirmed', async () => {
    const owner = await registerOwner();

    const denied = await request(app)
      .post('/api/v1/owner/recovery-key')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ password: 'WrongPassword999' });
    expect(denied.status).toBe(400);

    const rotated = await request(app)
      .post('/api/v1/owner/recovery-key')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ password: PASSWORD });
    expect(rotated.status).toBe(200);
    expect(rotated.body.data.recoveryKey).toMatch(/^[a-f0-9]{64}$/);
    expect(rotated.body.data.recoveryKey).not.toBe(owner.recoveryKey);
  });
});

describe('activity history', () => {
  it('records authentication events for the owner', async () => {
    await registerOwner();
    await loginDevice('activity-device-0009');

    const recovery = await request(app).post('/api/v1/auth/login').send({
      email: ownerPayload.email,
      password: PASSWORD,
      device: ownerPayload.device,
    });
    expect(recovery.status).toBe(200);
    const accessToken = recovery.body.data.accessToken as string;

    const activity = await request(app)
      .get('/api/v1/devices/activity?limit=10')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(activity.status).toBe(200);
    const events = (activity.body.data as Array<{ event: string }>).map((log) => log.event);
    expect(events).toContain('setup_completed');
    expect(events).toContain('login_pending');
    expect(events).toContain('login_success');
  });
});
