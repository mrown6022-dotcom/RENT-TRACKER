import type { ApiSuccess } from '../../types/api';
import type {
  ActivityItem,
  AuthenticatedLogin,
  DeviceWithCurrent,
  LoginRequestItem,
  Owner,
  PendingDeviceStatus,
  PendingLogin,
  RecoverResult,
  RegisterResult,
  SessionItem,
  SetupStatus,
} from '../../types/auth';
import { client } from '../../lib/api/client';
import { refreshClient } from '../../lib/api/refreshClient';

// Unauthenticated endpoints use the interceptor-free client to avoid refresh loops.
const publicClient = refreshClient;

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  setupToken: string;
  device: { id: string; name?: string };
}

export interface LoginInput {
  email: string;
  password: string;
  device: { id: string; name?: string };
}

export interface RecoverInput {
  email: string;
  recoveryKey: string;
  newPassword: string;
  device: { id: string; name?: string };
}

export async function getSetupStatus(): Promise<SetupStatus> {
  const res = await publicClient.get<ApiSuccess<SetupStatus>>('/auth/setup-status');
  return res.data.data;
}

export async function register(input: RegisterInput): Promise<RegisterResult> {
  const res = await publicClient.post<ApiSuccess<RegisterResult>>('/auth/register', input);
  return res.data.data;
}

export async function login(input: LoginInput): Promise<AuthenticatedLogin | PendingLogin> {
  const res = await publicClient.post<ApiSuccess<AuthenticatedLogin | PendingLogin>>(
    '/auth/login',
    input,
  );
  return res.data.data;
}

export async function refreshSession(): Promise<{ accessToken: string }> {
  const res = await publicClient.post<ApiSuccess<{ accessToken: string }>>('/auth/refresh');
  return res.data.data;
}

export async function logout(): Promise<void> {
  await publicClient.post('/auth/logout');
}

export async function getDeviceStatus(pendingToken: string): Promise<{ status: PendingDeviceStatus }> {
  const res = await publicClient.get<ApiSuccess<{ status: PendingDeviceStatus }>>(
    '/auth/device-status',
    { headers: { Authorization: `Bearer ${pendingToken}` } },
  );
  return res.data.data;
}

export async function recover(input: RecoverInput): Promise<RecoverResult> {
  const res = await publicClient.post<ApiSuccess<RecoverResult>>('/auth/recover', input);
  return res.data.data;
}

export async function getMe(): Promise<Owner> {
  const res = await client.get<ApiSuccess<Owner>>('/owner/me');
  return res.data.data;
}

export async function updateProfile(input: { name: string; email: string }): Promise<Owner> {
  const res = await client.patch<ApiSuccess<Owner>>('/owner/me', input);
  return res.data.data;
}

export async function changePassword(input: {
  currentPassword: string;
  newPassword: string;
}): Promise<{ changed: boolean }> {
  const res = await client.post<ApiSuccess<{ changed: boolean }>>('/owner/change-password', input);
  return res.data.data;
}

export async function rotateRecoveryKey(input: { password: string }): Promise<{ recoveryKey: string }> {
  const res = await client.post<ApiSuccess<{ recoveryKey: string }>>('/owner/recovery-key', input);
  return res.data.data;
}

export async function listPendingRequests(): Promise<LoginRequestItem[]> {
  const res = await client.get<ApiSuccess<LoginRequestItem[]>>('/device-requests');
  return res.data.data;
}

export async function getPendingRequestsCount(): Promise<{ count: number }> {
  const res = await client.get<ApiSuccess<{ count: number }>>('/device-requests/count');
  return res.data.data;
}

export async function approveRequest(requestId: string): Promise<void> {
  await client.post(`/device-requests/${encodeURIComponent(requestId)}/approve`);
}

export async function rejectRequest(requestId: string): Promise<void> {
  await client.post(`/device-requests/${encodeURIComponent(requestId)}/reject`);
}

export async function listDevices(): Promise<DeviceWithCurrent[]> {
  const res = await client.get<ApiSuccess<DeviceWithCurrent[]>>('/devices');
  return res.data.data;
}

export async function revokeDevice(deviceMongoId: string): Promise<void> {
  await client.delete(`/devices/${encodeURIComponent(deviceMongoId)}`);
}

export async function listSessions(): Promise<SessionItem[]> {
  const res = await client.get<ApiSuccess<SessionItem[]>>('/auth/sessions');
  return res.data.data;
}

export async function revokeSession(sessionId: string): Promise<void> {
  await client.delete(`/auth/sessions/${encodeURIComponent(sessionId)}`);
}

export async function logoutOtherSessions(): Promise<{ revokedCount: number }> {
  const res = await client.post<ApiSuccess<{ revokedCount: number }>>('/auth/logout-others');
  return res.data.data;
}

export async function listActivity(limit = 50): Promise<ActivityItem[]> {
  const res = await client.get<ApiSuccess<ActivityItem[]>>('/devices/activity', {
    params: { limit },
  });
  return res.data.data;
}
