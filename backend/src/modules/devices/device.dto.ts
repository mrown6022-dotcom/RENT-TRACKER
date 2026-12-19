import type { DeviceDocument } from './device.model.js';
import type { LoginRequestDocument } from './loginRequest.model.js';

export function toDeviceDto(device: DeviceDocument) {
  return {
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
  };
}

export function toLoginRequestDto(request: LoginRequestDocument) {
  return {
    id: request._id.toString(),
    deviceId: request.deviceId,
    deviceName: request.deviceName,
    platform: request.platform,
    ip: request.ip,
    status: request.status,
    expiresAt: request.expiresAt,
    createdAt: request.createdAt,
  };
}
