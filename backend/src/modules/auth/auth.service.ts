import crypto from 'node:crypto';
import { Types } from 'mongoose';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';
import { logLoginEvent } from '../../utils/activity.js';
import { hashPassword, hashToken, verifyPassword, verifyTokenHash } from '../../utils/password.js';
import { parseUserAgent } from '../../utils/parseUserAgent.js';
import { safeCompare } from '../../utils/timingSafe.js';
import {
  signAccessToken,
  signPendingToken,
  signRefreshToken,
  verifyPendingToken,
  verifyRefreshToken,
} from '../../utils/jwt.js';
import { assertObjectId } from '../../utils/objectId.js';
import type { LoginInput, RecoverInput, RegisterInput } from './auth.schema.js';
import type { RequestMeta } from './auth.types.js';
import { createNotification } from '../notifications/notification.service.js';
import { areLoginRequestAlertsEnabled } from '../settings/settings.service.js';
import { toOwnerDto } from './owner.dto.js';
import { OwnerModel } from './owner.model.js';
import { SessionModel } from './session.model.js';
import { toDeviceDto } from '../devices/device.dto.js';
import { DeviceModel } from '../devices/device.model.js';
import {
  LoginRequestModel,
  type LoginRequestStatus,
} from '../devices/loginRequest.model.js';

const LOCK_THRESHOLD = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;
const LOGIN_REQUEST_TTL_MS = 24 * 60 * 60 * 1000;
const INVALID_CREDENTIALS = new ApiError(
  401,
  'INVALID_CREDENTIALS',
  'Invalid email or password',
);
const INVALID_REFRESH = new ApiError(
  401,
  'REFRESH_TOKEN_INVALID',
  'Session expired. Please sign in again.',
);

interface DeviceInfo {
  deviceId: string;
  name: string;
  platform: string;
  userAgent: string;
  ip: string;
}

interface SessionTokens {
  accessToken: string;
  refreshToken: string;
  sessionId: string;
}

function buildDeviceInfo(
  device: { id: string; name?: string | undefined },
  meta: RequestMeta,
): DeviceInfo {
  const parsed = parseUserAgent(meta.userAgent);
  return {
    deviceId: device.id,
    name: device.name?.trim() || parsed.name,
    platform: meta.platform,
    userAgent: meta.userAgent,
    ip: meta.ip,
  };
}

async function createSession(
  ownerId: Types.ObjectId,
  device: DeviceInfo,
): Promise<SessionTokens> {
  const sessionId = new Types.ObjectId();
  const accessToken = signAccessToken({
    sub: ownerId.toString(),
    deviceId: device.deviceId,
    sessionId: sessionId.toString(),
  });
  const refreshToken = signRefreshToken({
    sub: ownerId.toString(),
    sessionId: sessionId.toString(),
  });
  const refreshTokenHash = await hashToken(refreshToken);

  await SessionModel.create({
    _id: sessionId,
    ownerId,
    deviceId: device.deviceId,
    deviceName: device.name,
    userAgent: device.userAgent,
    ip: device.ip,
    refreshTokenHash,
    expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000),
    revokedAt: null,
    lastUsedAt: new Date(),
  });

  return { accessToken, refreshToken, sessionId: sessionId.toString() };
}

async function revokeAllSessions(
  ownerId: Types.ObjectId,
  meta: RequestMeta,
  context: { deviceId: string; deviceName: string; detail: string },
): Promise<void> {
  await SessionModel.updateMany(
    { ownerId, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
  await logLoginEvent(ownerId, 'refresh_reuse_detected', {
    deviceId: context.deviceId,
    deviceName: context.deviceName,
    meta,
    detail: context.detail,
  });
}

export async function isSetupRequired(): Promise<boolean> {
  return (await OwnerModel.exists({})) === null;
}

export async function registerOwner(input: RegisterInput, meta: RequestMeta) {
  if (!safeCompare(input.setupToken, env.SETUP_TOKEN)) {
    throw new ApiError(403, 'FORBIDDEN', 'Invalid setup token');
  }

  if (await OwnerModel.exists({})) {
    throw new ApiError(409, 'CONFLICT', 'Owner account already exists');
  }

  const recoveryKey = crypto.randomBytes(32).toString('hex');
  const [passwordHash, recoveryKeyHash] = await Promise.all([
    hashPassword(input.password),
    hashPassword(recoveryKey),
  ]);

  let owner;
  try {
    owner = await OwnerModel.create({
      name: input.name,
      email: input.email,
      passwordHash,
      recoveryKeyHash,
      lastLoginAt: new Date(),
    });
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code?: number }).code === 11_000
    ) {
      throw new ApiError(409, 'CONFLICT', 'Owner account already exists');
    }
    throw error;
  }

  const deviceInfo = buildDeviceInfo(input.device, meta);
  const now = new Date();
  const device = await DeviceModel.create({
    ownerId: owner._id,
    ...deviceInfo,
    status: 'approved',
    approvedAt: now,
    lastActiveAt: now,
  });

  const tokens = await createSession(owner._id, deviceInfo);

  await logLoginEvent(owner._id, 'setup_completed', {
    deviceId: deviceInfo.deviceId,
    deviceName: deviceInfo.name,
    meta,
    detail: 'Initial owner account created',
  });

  return {
    owner: toOwnerDto(owner),
    device: toDeviceDto(device),
    recoveryKey,
    ...tokens,
  };
}

export type LoginResult =
  | {
      status: 'authenticated';
      owner: ReturnType<typeof toOwnerDto>;
      device: ReturnType<typeof toDeviceDto>;
      accessToken: string;
      refreshToken: string;
    }
  | {
      status: 'pending';
      pendingToken: string;
      request: { id: string; expiresAt: Date };
      device: ReturnType<typeof toDeviceDto>;
    };

export async function loginOwner(input: LoginInput, meta: RequestMeta): Promise<LoginResult> {
  const owner = await OwnerModel.findOne({ email: input.email });
  if (!owner) {
    throw INVALID_CREDENTIALS;
  }

  if (owner.lockUntil && owner.lockUntil.getTime() > Date.now()) {
    throw new ApiError(
      429,
      'ACCOUNT_LOCKED',
      'Too many failed attempts. Please try again later.',
    );
  }

  const passwordValid = await verifyPassword(input.password, owner.passwordHash);
  if (!passwordValid) {
    const attempts = owner.failedLoginAttempts + 1;
    const shouldLock = attempts >= LOCK_THRESHOLD;

    await OwnerModel.updateOne(
      { _id: owner._id },
      {
        failedLoginAttempts: shouldLock ? 0 : attempts,
        ...(shouldLock ? { lockUntil: new Date(Date.now() + LOCK_DURATION_MS) } : {}),
      },
    );

    const deviceInfo = buildDeviceInfo(input.device, meta);
    await logLoginEvent(owner._id, 'login_failed', {
      deviceId: deviceInfo.deviceId,
      deviceName: deviceInfo.name,
      meta,
      detail: `Failed attempt ${attempts}`,
    });

    if (shouldLock) {
      throw new ApiError(
        429,
        'ACCOUNT_LOCKED',
        'Too many failed attempts. Please try again in 15 minutes.',
      );
    }
    throw INVALID_CREDENTIALS;
  }

  await OwnerModel.updateOne(
    { _id: owner._id },
    { failedLoginAttempts: 0, lockUntil: null, lastLoginAt: new Date() },
  );

  const deviceInfo = buildDeviceInfo(input.device, meta);
  let device = await DeviceModel.findOne({
    ownerId: owner._id,
    deviceId: deviceInfo.deviceId,
  });

  if (device && (device.status === 'rejected' || device.status === 'revoked')) {
    await logLoginEvent(owner._id, 'device_blocked', {
      deviceId: deviceInfo.deviceId,
      deviceName: deviceInfo.name,
      meta,
      detail: `Device status: ${device.status}`,
    });
    throw new ApiError(
      403,
      'DEVICE_BLOCKED',
      'This device is not approved. Approve it from an approved device or use account recovery.',
    );
  }

  if (device && device.status === 'approved') {
    const now = new Date();
    await DeviceModel.updateOne(
      { _id: device._id },
      {
        lastActiveAt: now,
        name: deviceInfo.name,
        userAgent: deviceInfo.userAgent,
        platform: deviceInfo.platform,
        ip: deviceInfo.ip,
      },
    );

    const tokens = await createSession(owner._id, deviceInfo);
    await logLoginEvent(owner._id, 'login_success', {
      deviceId: deviceInfo.deviceId,
      deviceName: deviceInfo.name,
      meta,
      detail: 'Approved device login',
    });

    return {
      status: 'authenticated',
      owner: toOwnerDto(owner),
      device: toDeviceDto(device),
      ...tokens,
    };
  }

  if (!device) {
    device = await DeviceModel.create({
      ownerId: owner._id,
      ...deviceInfo,
      status: 'pending',
    });
  } else {
    await DeviceModel.updateOne(
      { _id: device._id },
      {
        name: deviceInfo.name,
        userAgent: deviceInfo.userAgent,
        platform: deviceInfo.platform,
        ip: deviceInfo.ip,
      },
    );
  }

  let request = await LoginRequestModel.findOne({
    ownerId: owner._id,
    deviceId: deviceInfo.deviceId,
    status: 'pending',
    expiresAt: { $gt: new Date() },
  });

  if (!request) {
    request = await LoginRequestModel.create({
      ownerId: owner._id,
      deviceId: deviceInfo.deviceId,
      deviceName: deviceInfo.name,
      userAgent: deviceInfo.userAgent,
      platform: deviceInfo.platform,
      ip: deviceInfo.ip,
      status: 'pending',
      expiresAt: new Date(Date.now() + LOGIN_REQUEST_TTL_MS),
    });
  }

  const pendingToken = signPendingToken({
    sub: owner._id.toString(),
    requestId: request._id.toString(),
    deviceId: deviceInfo.deviceId,
  });

  try {
    if (await areLoginRequestAlertsEnabled(owner._id)) {
      await createNotification(owner._id, {
        type: 'login_request',
        title: 'New login request',
        message: `${deviceInfo.name} is requesting access to your account. Review and approve or reject it.`,
        link: '/devices',
        dedupeKey: `login_request:${request._id.toString()}`,
      });
    }
  } catch (error) {
    console.error('[notifications] Failed to create login request notification', error);
  }

  await logLoginEvent(owner._id, 'login_pending', {
    deviceId: deviceInfo.deviceId,
    deviceName: deviceInfo.name,
    meta,
    detail: 'New device awaiting approval',
  });

  return {
    status: 'pending',
    pendingToken,
    request: { id: request._id.toString(), expiresAt: request.expiresAt },
    device: toDeviceDto(device),
  };
}

export async function refreshSession(
  refreshToken: string | undefined,
  meta: RequestMeta,
): Promise<{ accessToken: string; refreshToken: string }> {
  if (!refreshToken) {
    throw INVALID_REFRESH;
  }

  const payload = verifyRefreshToken(refreshToken);
  const session = await SessionModel.findById(payload.sessionId);

  if (!session || session.ownerId.toString() !== payload.sub) {
    throw INVALID_REFRESH;
  }

  if (session.revokedAt) {
    // Only a token superseded by rotation signals possible theft. Sessions
    // revoked explicitly (logout, sign out others, device revocation, recovery)
    // must simply fail - otherwise a revoked device retrying its stale cookie
    // would sign the owner out of their active, approved device.
    if (session.replacedBySessionId) {
      await revokeAllSessions(session.ownerId, meta, {
        deviceId: session.deviceId,
        deviceName: session.deviceName,
        detail: 'Rotated refresh token reused - all sessions revoked',
      });
    }
    throw INVALID_REFRESH;
  }

  if (session.expiresAt.getTime() <= Date.now()) {
    throw INVALID_REFRESH;
  }

  const tokenMatches = await verifyTokenHash(refreshToken, session.refreshTokenHash);
  if (!tokenMatches) {
    await revokeAllSessions(session.ownerId, meta, {
      deviceId: session.deviceId,
      deviceName: session.deviceName,
      detail: 'Refresh token mismatch - all sessions revoked',
    });
    throw INVALID_REFRESH;
  }

  const device = await DeviceModel.findOne({
    ownerId: session.ownerId,
    deviceId: session.deviceId,
  });

  if (!device || device.status !== 'approved') {
    await SessionModel.updateOne({ _id: session._id }, { revokedAt: new Date() });
    throw new ApiError(403, 'DEVICE_BLOCKED', 'This device is no longer approved');
  }

  // Atomically claim the session so concurrent refreshes cannot both rotate it.
  const claimed = await SessionModel.findOneAndUpdate(
    { _id: session._id, revokedAt: null, expiresAt: { $gt: new Date() } },
    { $set: { revokedAt: new Date(), lastUsedAt: new Date() } },
    { returnDocument: 'after' },
  );

  if (!claimed) {
    await revokeAllSessions(session.ownerId, meta, {
      deviceId: session.deviceId,
      deviceName: session.deviceName,
      detail: 'Concurrent refresh detected - all sessions revoked',
    });
    throw INVALID_REFRESH;
  }

  const tokens = await createSession(session.ownerId, {
    deviceId: session.deviceId,
    name: device.name,
    platform: device.platform,
    userAgent: meta.userAgent,
    ip: meta.ip,
  });

  await SessionModel.updateOne(
    { _id: session._id },
    { replacedBySessionId: new Types.ObjectId(tokens.sessionId) },
  );
  await DeviceModel.updateOne({ _id: device._id }, { lastActiveAt: new Date() });

  return { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken };
}

export async function logoutOwner(refreshToken: string | undefined): Promise<void> {
  if (!refreshToken) {
    return;
  }

  try {
    const payload = verifyRefreshToken(refreshToken);
    const session = await SessionModel.findOne({
      _id: payload.sessionId,
      ownerId: payload.sub,
    });

    if (session && !session.revokedAt) {
      await SessionModel.updateOne({ _id: session._id }, { revokedAt: new Date() });
      await logLoginEvent(session.ownerId, 'logout', {
        deviceId: session.deviceId,
        deviceName: session.deviceName,
        detail: 'Owner logged out',
      });
    }
  } catch {
    // Invalid or expired token - the cookie is cleared regardless.
  }
}

export async function getDeviceRequestStatus(
  pendingToken: string,
): Promise<{ status: LoginRequestStatus }> {
  const payload = verifyPendingToken(pendingToken);
  const request = await LoginRequestModel.findById(payload.requestId);

  if (
    !request ||
    request.ownerId.toString() !== payload.sub ||
    request.deviceId !== payload.deviceId
  ) {
    return { status: 'expired' };
  }

  if (request.status === 'pending' && request.expiresAt.getTime() <= Date.now()) {
    return { status: 'expired' };
  }

  return { status: request.status };
}

export async function recoverAccount(input: RecoverInput, meta: RequestMeta) {
  const owner = await OwnerModel.findOne({ email: input.email });

  if (!owner) {
    throw new ApiError(401, 'RECOVERY_FAILED', 'Invalid recovery details');
  }

  const recoveryValid = await verifyPassword(input.recoveryKey, owner.recoveryKeyHash);
  if (!recoveryValid) {
    await logLoginEvent(owner._id, 'recovery_failed', {
      meta,
      detail: 'Invalid recovery key',
    });
    throw new ApiError(401, 'RECOVERY_FAILED', 'Invalid recovery details');
  }

  const newRecoveryKey = crypto.randomBytes(32).toString('hex');
  const [passwordHash, recoveryKeyHash] = await Promise.all([
    hashPassword(input.newPassword),
    hashPassword(newRecoveryKey),
  ]);

  await OwnerModel.updateOne(
    { _id: owner._id },
    {
      passwordHash,
      recoveryKeyHash,
      failedLoginAttempts: 0,
      lockUntil: null,
      lastLoginAt: new Date(),
    },
  );

  const now = new Date();

  await SessionModel.updateMany(
    { ownerId: owner._id, revokedAt: null },
    { $set: { revokedAt: now } },
  );

  await DeviceModel.updateMany(
    { ownerId: owner._id, status: 'approved' },
    { $set: { status: 'revoked', revokedAt: now } },
  );

  await LoginRequestModel.updateMany(
    { ownerId: owner._id, status: 'pending' },
    { $set: { status: 'rejected', decidedAt: now } },
  );

  const deviceInfo = buildDeviceInfo(input.device, meta);
  owner.lastLoginAt = now;
  const device = await DeviceModel.findOneAndUpdate(
    { ownerId: owner._id, deviceId: deviceInfo.deviceId },
    {
      $set: {
        ...deviceInfo,
        status: 'approved',
        approvedAt: now,
        revokedAt: null,
        lastActiveAt: now,
      },
    },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  );

  if (!device) {
    throw new ApiError(500, 'INTERNAL_ERROR', 'Account recovery failed');
  }

  const tokens = await createSession(owner._id, deviceInfo);

  await logLoginEvent(owner._id, 'account_recovered', {
    deviceId: deviceInfo.deviceId,
    deviceName: deviceInfo.name,
    meta,
    detail: 'Recovery key used; all previous devices and sessions revoked',
  });

  return {
    owner: toOwnerDto(owner),
    device: toDeviceDto(device),
    recoveryKey: newRecoveryKey,
    ...tokens,
  };
}

export async function listOwnerSessions(ownerId: string, currentSessionId: string) {
  const sessions = await SessionModel.find({
    ownerId: assertObjectId(ownerId, 'Owner not found'),
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  })
    .sort({ createdAt: -1 })
    .lean();

  return sessions.map((session) => ({
    id: session._id.toString(),
    deviceId: session.deviceId,
    deviceName: session.deviceName,
    ip: session.ip,
    createdAt: session.createdAt,
    lastUsedAt: session.lastUsedAt,
    expiresAt: session.expiresAt,
    current: session._id.toString() === currentSessionId,
  }));
}

export async function revokeOwnerSession(
  ownerId: string,
  sessionId: string,
  currentSessionId: string,
) {
  const session = await SessionModel.findOne({
    _id: assertObjectId(sessionId, 'Session not found'),
    ownerId: assertObjectId(ownerId, 'Owner not found'),
  });

  if (!session) {
    throw ApiError.notFound('Session not found');
  }

  if (session._id.toString() === currentSessionId) {
    throw new ApiError(
      400,
      'CANNOT_REVOKE_CURRENT_SESSION',
      'Use logout to end the current session',
    );
  }

  if (!session.revokedAt) {
    await SessionModel.updateOne({ _id: session._id }, { revokedAt: new Date() });
    await logLoginEvent(session.ownerId, 'sessions_revoked', {
      deviceId: session.deviceId,
      deviceName: session.deviceName,
      detail: 'Session revoked from account settings',
    });
  }

  return { revoked: true };
}

export async function logoutOtherSessions(ownerId: string, currentSessionId: string) {
  const result = await SessionModel.updateMany(
    {
      ownerId: assertObjectId(ownerId, 'Owner not found'),
      revokedAt: null,
      _id: { $ne: assertObjectId(currentSessionId, 'Session not found') },
    },
    { $set: { revokedAt: new Date() } },
  );

  if (result.modifiedCount > 0) {
    await logLoginEvent(assertObjectId(ownerId), 'sessions_revoked', {
      detail: `${result.modifiedCount} other session(s) revoked`,
    });
  }

  return { revokedCount: result.modifiedCount };
}
