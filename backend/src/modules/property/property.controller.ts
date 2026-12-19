import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/apiResponse.js';
import { getAuthUser } from '../auth/auth.helpers.js';
import type { UpdatePropertyInput } from './property.schema.js';
import * as propertyService from './property.service.js';

export async function getProperty(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(res, await propertyService.getOrCreateProperty(user.id));
}

export async function updateProperty(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(
    res,
    await propertyService.updateProperty(user.id, req.body as UpdatePropertyInput),
  );
}
