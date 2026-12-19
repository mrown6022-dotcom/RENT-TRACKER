import type { Request, Response } from 'express';
import { ApiError } from '../../utils/ApiError.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { readParam } from '../../utils/params.js';
import { zodIssuesToFields } from '../../utils/zodFields.js';
import { getAuthUser } from '../auth/auth.helpers.js';
import * as unitService from './unit.service.js';
import { listUnitsQuerySchema } from './unit.schema.js';
import type { CreateUnitInput, UpdateUnitInput } from './unit.schema.js';

export async function listUnits(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  const parsed = listUnitsQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Validation failed', zodIssuesToFields(parsed.error));
  }
  sendSuccess(res, await unitService.listUnits(user.id, parsed.data));
}

export async function getUnit(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(res, await unitService.getUnitById(user.id, readParam(req.params.id)));
}

export async function createUnit(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  const unit = await unitService.createUnit(user.id, req.body as CreateUnitInput);
  res.status(201).json({ success: true, data: unit });
}

export async function updateUnit(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(res, await unitService.updateUnit(user.id, readParam(req.params.id), req.body as UpdateUnitInput));
}

export async function archiveUnit(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(res, await unitService.archiveUnit(user.id, readParam(req.params.id)));
}

export async function restoreUnit(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(res, await unitService.restoreUnit(user.id, readParam(req.params.id)));
}
