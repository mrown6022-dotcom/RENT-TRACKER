import type { Request, Response } from 'express';
import { ApiError } from '../../utils/ApiError.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { readParam } from '../../utils/params.js';
import { zodIssuesToFields } from '../../utils/zodFields.js';
import { getAuthUser } from '../auth/auth.helpers.js';
import { activityQuerySchema } from './device.schema.js';
import * as deviceService from './device.service.js';

export async function listRequests(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(res, await deviceService.listPendingRequests(user.id));
}

export async function countRequests(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(res, { count: await deviceService.countPendingRequests(user.id) });
}

export async function approve(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(
    res,
    await deviceService.approveRequest(user.id, readParam(req.params.id), user.deviceId),
  );
}

export async function reject(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(
    res,
    await deviceService.rejectRequest(user.id, readParam(req.params.id), user.deviceId),
  );
}

export async function listDevices(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(res, await deviceService.listDevices(user.id, user.deviceId));
}

export async function revoke(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(
    res,
    await deviceService.revokeDevice(user.id, readParam(req.params.id), user.deviceId),
  );
}

export async function listActivity(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  const parsed = activityQuerySchema.safeParse(req.query);

  if (!parsed.success) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      'Validation failed',
      zodIssuesToFields(parsed.error),
    );
  }

  sendSuccess(res, await deviceService.listActivity(user.id, parsed.data.limit));
}
