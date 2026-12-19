import type { Types } from 'mongoose';
import { LoginLogModel, type LoginEvent } from '../modules/auth/loginLog.model.js';
import type { RequestMeta } from '../modules/auth/auth.types.js';

interface LogContext {
  deviceId?: string;
  deviceName?: string;
  meta?: RequestMeta;
  detail?: string;
}

/** Best-effort activity log - logging failures must never break auth. */
export async function logLoginEvent(
  ownerId: Types.ObjectId,
  event: LoginEvent,
  context: LogContext = {},
): Promise<void> {
  try {
    await LoginLogModel.create({
      ownerId,
      event,
      deviceId: context.deviceId ?? '',
      deviceName: context.deviceName ?? '',
      ip: context.meta?.ip ?? '',
      userAgent: context.meta?.userAgent ?? '',
      detail: context.detail ?? '',
    });
  } catch (error) {
    console.error('[activity] Failed to write login event', error);
  }
}
