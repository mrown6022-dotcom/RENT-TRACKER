import type { Request, Response } from 'express';
import { ApiError } from '../../utils/ApiError.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { readParam } from '../../utils/params.js';
import { zodIssuesToFields } from '../../utils/zodFields.js';
import { getAuthUser } from '../auth/auth.helpers.js';
import * as tenantService from './tenant.service.js';
import { listTenantsQuerySchema } from './tenant.schema.js';
import type {
  ArchiveTenantInput,
  CreateTenantInput,
  UpdateTenantInput,
} from './tenant.schema.js';

export async function listTenants(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  const parsed = listTenantsQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Validation failed', zodIssuesToFields(parsed.error));
  }
  sendSuccess(res, await tenantService.listTenants(user.id, parsed.data));
}

export async function getTenant(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(res, await tenantService.getTenantProfile(user.id, readParam(req.params.id)));
}

export async function createTenant(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  const profile = await tenantService.createTenant(user.id, req.body as CreateTenantInput);
  res.status(201).json({ success: true, data: profile });
}

export async function updateTenant(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(
    res,
    await tenantService.updateTenant(user.id, readParam(req.params.id), req.body as UpdateTenantInput),
  );
}

export async function archiveTenant(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(
    res,
    await tenantService.archiveTenant(user.id, readParam(req.params.id), req.body as ArchiveTenantInput),
  );
}

export async function deleteTenant(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(
    res,
    await tenantService.deleteTenant(user.id, readParam(req.params.id)),
  );
}
