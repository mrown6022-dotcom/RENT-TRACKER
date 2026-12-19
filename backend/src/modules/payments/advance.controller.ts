import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/apiResponse.js';
import { getAuthUser } from '../auth/auth.helpers.js';
import { readParam } from '../../utils/params.js';
import { parseQuery } from '../../utils/query.js';
import * as advanceService from './advance.service.js';
import { z } from 'zod';

const listQuerySchema = z.object({
  tenancyId: z.string().optional(),
  tenantId: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
  page: z.coerce.number().int().min(1).optional(),
});

export async function listAdvances(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  const query = parseQuery(listQuerySchema, req.query);
  sendSuccess(res, await advanceService.listAdvances(user.id, query));
}

export async function getAdvanceByTenancy(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(res, await advanceService.getAdvanceByTenancy(user.id, readParam(req.params.tenancyId)));
}

export async function adjustAdvance(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(
    res,
    await advanceService.adjustAdvance(user.id, readParam(req.params.tenancyId), req.body as { amountPaisa: number; type: 'credit' | 'debit'; description: string; billingMonth?: string }),
    201
  );
}