import { ApiError } from '../../utils/ApiError.js';
import { logLoginEvent } from '../../utils/activity.js';
import { assertObjectId } from '../../utils/objectId.js';
import { SessionModel } from '../auth/session.model.js';
import { LoginLogModel } from '../auth/loginLog.model.js';
import { createNotification } from '../notifications/notification.service.js';
import { toDeviceDto, toLoginRequestDto } from './device.dto.js';
import { DeviceModel } from './device.model.js';
import { LoginRequestModel } from './loginRequest.model.js';

export async function listPendingRequests(ownerId: string) {
  const requests = await LoginRequestModel.find({
    ownerId: assertObjectId(ownerId, 'Owner not found'),
    status: 'pending',
    expiresAt: { $gt: new Date() },
  })
    .sort({ createdAt: 1 })
    .lean();

  return requests.map((request) => ({
    id: request._id.toString(),
    deviceId: request.deviceId,
    deviceName: request.deviceName,
    platform: request.platform,
    ip: request.ip,
    status: request.status,
    expiresAt: request.expiresAt,
    createdAt: request.createdAt,
  }));
}

export async function countPendingRequests(ownerId: string): Promise<number> {
  return LoginRequestModel.countDocuments({
    ownerId: assertObjectId(ownerId, 'Owner not found'),
    status: 'pending',
    expiresAt: { $gt: new Date() },
  });
}

export async function approveRequest(
  ownerId: string,
  requestId: string,
  decidedByDeviceId: string,
) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const request = await LoginRequestModel.findOne({
    _id: assertObjectId(requestId, 'Login request not found'),
    ownerId: ownerObjectId,
  });

  if (!request) {
    throw ApiError.notFound('Login request not found');
  }

  if (request.status !== 'pending') {
    throw new ApiError(409, 'CONFLICT', 'This login request has already been handled');
  }

  if (request.expiresAt.getTime() <= Date.now()) {
    await LoginRequestModel.updateOne(
      { _id: request._id, status: 'pending' },
      { $set: { status: 'expired' } },
    );
    throw new ApiError(410, 'REQUEST_EXPIRED', 'This login request has expired');
  }

  const now = new Date();
  // Atomically claim the request so two concurrent decisions cannot both win.
  const claimed = await LoginRequestModel.findOneAndUpdate(
    { _id: request._id, ownerId: ownerObjectId, status: 'pending' },
    { $set: { status: 'approved', decidedAt: now, decidedByDeviceId } },
    { returnDocument: 'after' },
  );

  if (!claimed) {
    throw new ApiError(409, 'CONFLICT', 'This login request has already been handled');
  }

  const device = await DeviceModel.findOneAndUpdate(
    { ownerId: ownerObjectId, deviceId: claimed.deviceId },
    {
      $set: {
        name: claimed.deviceName,
        userAgent: claimed.userAgent,
        platform: claimed.platform,
        ip: claimed.ip,
        status: 'approved',
        approvedAt: now,
        revokedAt: null,
        lastActiveAt: now,
      },
    },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  );

  if (!device) {
    throw new ApiError(500, 'INTERNAL_ERROR', 'Failed to approve device');
  }

  // Any other stale pending request for this device is closed.
  await LoginRequestModel.updateMany(
    { ownerId: ownerObjectId, deviceId: claimed.deviceId, status: 'pending', _id: { $ne: claimed._id } },
    { $set: { status: 'rejected', decidedAt: now, decidedByDeviceId } },
  );

  await logLoginEvent(ownerObjectId, 'device_approved', {
    deviceId: claimed.deviceId,
    deviceName: claimed.deviceName,
    detail: `Approved by device ${decidedByDeviceId}`,
  });

  await createNotification(ownerObjectId, {
    type: 'device_status',
    title: 'Device approved',
    message: `${claimed.deviceName} was approved and can now access your account.`,
    link: '/devices',
  }).catch((error: unknown) =>
    console.error('[notifications] Failed to create device approval notification', error),
  );

  return { request: toLoginRequestDto(claimed), device: toDeviceDto(device) };
}

export async function rejectRequest(
  ownerId: string,
  requestId: string,
  decidedByDeviceId: string,
) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const request = await LoginRequestModel.findOne({
    _id: assertObjectId(requestId, 'Login request not found'),
    ownerId: ownerObjectId,
  });

  if (!request) {
    throw ApiError.notFound('Login request not found');
  }

  if (request.status !== 'pending') {
    throw new ApiError(409, 'CONFLICT', 'This login request has already been handled');
  }

  if (request.expiresAt.getTime() <= Date.now()) {
    await LoginRequestModel.updateOne(
      { _id: request._id, status: 'pending' },
      { $set: { status: 'expired' } },
    );
    throw new ApiError(410, 'REQUEST_EXPIRED', 'This login request has expired');
  }

  const now = new Date();
  const claimed = await LoginRequestModel.findOneAndUpdate(
    { _id: request._id, ownerId: ownerObjectId, status: 'pending' },
    { $set: { status: 'rejected', decidedAt: now, decidedByDeviceId } },
    { returnDocument: 'after' },
  );

  if (!claimed) {
    throw new ApiError(409, 'CONFLICT', 'This login request has already been handled');
  }

  const existing = await DeviceModel.findOne({
    ownerId: ownerObjectId,
    deviceId: claimed.deviceId,
  });

  let device = existing;
  if (!existing) {
    device = await DeviceModel.create({
      ownerId: ownerObjectId,
      deviceId: claimed.deviceId,
      name: claimed.deviceName,
      userAgent: claimed.userAgent,
      platform: claimed.platform,
      ip: claimed.ip,
      status: 'rejected',
      revokedAt: null,
    });
  } else if (existing.status !== 'approved' && existing.status !== 'rejected') {
    device = await DeviceModel.findOneAndUpdate(
      { _id: existing._id },
      { $set: { status: 'rejected', revokedAt: null } },
      { returnDocument: 'after' },
    );
  }

  await logLoginEvent(ownerObjectId, 'device_rejected', {
    deviceId: claimed.deviceId,
    deviceName: claimed.deviceName,
    detail: `Rejected by device ${decidedByDeviceId}`,
  });

  await createNotification(ownerObjectId, {
    type: 'device_status',
    title: 'Device request rejected',
    message: `${claimed.deviceName} was rejected and cannot access your account.`,
    link: '/devices',
  }).catch((error: unknown) =>
    console.error('[notifications] Failed to create device rejection notification', error),
  );

  return {
    request: toLoginRequestDto(claimed),
    device: device ? toDeviceDto(device) : null,
  };
}

export async function listDevices(ownerId: string, currentDeviceId: string) {
  const devices = await DeviceModel.find({
    ownerId: assertObjectId(ownerId, 'Owner not found'),
    status: { $ne: 'pending' },
  })
    .sort({ createdAt: -1 })
    .lean();

  return devices.map((device) => ({
    id: device._id.toString(),
    deviceId: device.deviceId,
    name: device.name,
    platform: device.platform,
    status: device.status,
    ip: device.ip,
    approvedAt: device.approvedAt,
    revokedAt: device.revokedAt,
    lastActiveAt: device.lastActiveAt,
    createdAt: device.createdAt,
    current: device.deviceId === currentDeviceId,
  }));
}

export async function revokeDevice(
  ownerId: string,
  deviceMongoId: string,
  currentDeviceId: string,
) {
  const ownerObjectId = assertObjectId(ownerId, 'Owner not found');
  const device = await DeviceModel.findOne({
    _id: assertObjectId(deviceMongoId, 'Device not found'),
    ownerId: ownerObjectId,
  });

  if (!device) {
    throw ApiError.notFound('Device not found');
  }

  if (device.deviceId === currentDeviceId) {
    throw new ApiError(
      400,
      'CANNOT_REVOKE_CURRENT_DEVICE',
      'Use logout to end access from the current device',
    );
  }

  if (device.status !== 'revoked') {
    const now = new Date();
    await DeviceModel.updateOne(
      { _id: device._id },
      { $set: { status: 'revoked', revokedAt: now } },
    );
    await SessionModel.updateMany(
      { ownerId: ownerObjectId, deviceId: device.deviceId, revokedAt: null },
      { $set: { revokedAt: now } },
    );
    await LoginRequestModel.updateMany(
      { ownerId: ownerObjectId, deviceId: device.deviceId, status: 'pending' },
      { $set: { status: 'rejected', decidedAt: now } },
    );
    await logLoginEvent(ownerObjectId, 'device_revoked', {
      deviceId: device.deviceId,
      deviceName: device.name,
      detail: 'Device access revoked',
    });
  }

  return { revoked: true };
}

export async function listActivity(ownerId: string, limit: number) {
  const logs = await LoginLogModel.find({
    ownerId: assertObjectId(ownerId, 'Owner not found'),
  })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();

  return logs.map((log) => ({
    id: log._id.toString(),
    event: log.event,
    deviceId: log.deviceId,
    deviceName: log.deviceName,
    ip: log.ip,
    detail: log.detail,
    createdAt: log.createdAt,
  }));
}
