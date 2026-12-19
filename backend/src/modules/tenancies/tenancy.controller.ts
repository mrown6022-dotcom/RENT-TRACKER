import type { Request, Response } from 'express';
import { ApiError } from '../../utils/ApiError.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { readParam } from '../../utils/params.js';
import { zodIssuesToFields } from '../../utils/zodFields.js';
import { getAuthUser } from '../auth/auth.helpers.js';
import * as tenancyService from './tenancy.service.js';
import {
  createTenancySchema,
  endTenancySchema,
  listTenanciesQuerySchema,
  renewTenancySchema,
} from './tenancy.schema.js';

export async function listTenancies(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  const parsed = listTenanciesQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Validation failed', zodIssuesToFields(parsed.error));
  }
  sendSuccess(res, await tenancyService.listTenancies(user.id, parsed.data));
}

export async function getTenancy(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(res, await tenancyService.getTenancyById(user.id, readParam(req.params.id)));
}

export async function createTenancy(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  const input = createTenancySchema.parse(req.body);
  const tenancy = await tenancyService.createTenancy(user.id, input);
  res.status(201).json({ success: true, data: tenancy });
}

export async function renewTenancy(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  const input = renewTenancySchema.parse(req.body);
  sendSuccess(res, await tenancyService.renewTenancy(user.id, readParam(req.params.id), input));
}

export async function endTenancy(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  const input = endTenancySchema.parse(req.body);
  sendSuccess(res, await tenancyService.endTenancy(user.id, readParam(req.params.id), input));
}
