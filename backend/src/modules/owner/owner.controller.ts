import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/apiResponse.js';
import { getAuthUser } from '../auth/auth.helpers.js';
import type {
  ChangePasswordInput,
  RotateRecoveryKeyInput,
  UpdateProfileInput,
} from './owner.schema.js';
import * as ownerService from './owner.service.js';

export async function getMe(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(res, await ownerService.getOwnerProfile(user.id));
}

export async function updateMe(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(
    res,
    await ownerService.updateOwnerProfile(user.id, req.body as UpdateProfileInput),
  );
}

export async function changePassword(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(
    res,
    await ownerService.changeOwnerPassword(
      user.id,
      user.sessionId,
      req.body as ChangePasswordInput,
    ),
  );
}

export async function rotateRecoveryKey(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(
    res,
    await ownerService.rotateOwnerRecoveryKey(
      user.id,
      req.body as RotateRecoveryKeyInput,
    ),
  );
}
