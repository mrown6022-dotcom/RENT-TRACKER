import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/apiResponse.js';
import { getAuthUser } from '../auth/auth.helpers.js';
import type { UpdateSettingsInput } from './settings.schema.js';
import * as settingsService from './settings.service.js';

export async function getSettings(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(res, await settingsService.getSettings(user.id));
}

export async function updateSettings(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(
    res,
    await settingsService.updateSettings(user.id, req.body as UpdateSettingsInput),
  );
}
