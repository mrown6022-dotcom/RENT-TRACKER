export type DeviceStatus = 'pending' | 'approved' | 'rejected' | 'revoked';

export interface Owner {
  id: string;
  name: string;
  email: string;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface Device {
  id: string;
  deviceId: string;
  name: string;
  platform: string;
  status: DeviceStatus;
  ip: string;
  approvedAt: string | null;
  revokedAt: string | null;
  lastActiveAt: string | null;
  createdAt: string;
}

export interface DeviceWithCurrent extends Device {
  current: boolean;
}

export interface LoginRequestItem {
  id: string;
  deviceId: string;
  deviceName: string;
  platform: string;
  ip: string;
  status: 'pending' | 'approved' | 'rejected' | 'expired';
  expiresAt: string;
  createdAt: string;
}

export interface SessionItem {
  id: string;
  deviceId: string;
  deviceName: string;
  ip: string;
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string;
  current: boolean;
}

export interface ActivityItem {
  id: string;
  event: string;
  deviceId: string;
  deviceName: string;
  ip: string;
  detail: string;
  createdAt: string;
}

export interface PendingLogin {
  status: 'pending';
  pendingToken: string;
  request: { id: string; expiresAt: string };
  device: Device;
}

export interface AuthenticatedLogin {
  status: 'authenticated';
  owner: Owner;
  device: Device;
  accessToken: string;
}

export interface RegisterResult {
  owner: Owner;
  device: Device;
  accessToken: string;
  recoveryKey: string;
}

export interface RecoverResult {
  owner: Owner;
  device: Device;
  accessToken: string;
  recoveryKey: string;
}

export interface SetupStatus {
  setupRequired: boolean;
}

export type PendingDeviceStatus = 'pending' | 'approved' | 'rejected' | 'expired';
