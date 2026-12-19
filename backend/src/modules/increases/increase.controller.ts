import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/apiResponse.js';
import { readParam } from '../../utils/params.js';
import { parseQuery } from '../../utils/query.js';
import { getAuthUser } from '../auth/auth.helpers.js';
import {
  historyQuerySchema,
  previewQuerySchema,
  type ApplyIncreaseInput,
  type ManualAdjustmentInput,
  type UpsertPolicyInput,
} from './increase.schema.js';
import * as increaseService from './increase.service.js';

export async function listPolicies(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(res, await increaseService.listPolicies(user.id));
}

export async function getPolicy(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(
    res,
    await increaseService.getPolicyViewForTenancy(user.id, readParam(req.params.tenancyId)),
  );
}

export async function previewIncrease(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  const query = parseQuery(previewQuerySchema, req.query);
  sendSuccess(res, await increaseService.previewForTenancy(user.id, query));
}

export async function upsertPolicy(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(
    res,
    await increaseService.upsertPolicy(
      user.id,
      readParam(req.params.tenancyId),
      req.body as UpsertPolicyInput,
    ),
  );
}

export async function deletePolicy(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(res, await increaseService.deletePolicy(user.id, readParam(req.params.tenancyId)));
}

export async function applyIncrease(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(
    res,
    await increaseService.applyIncrease(
      user.id,
      readParam(req.params.tenancyId),
      req.body as ApplyIncreaseInput,
    ),
  );
}

export async function manualAdjustment(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(
    res,
    await increaseService.manualRentAdjustment(
      user.id,
      readParam(req.params.tenancyId),
      req.body as ManualAdjustmentInput,
    ),
  );
}

export async function listHistory(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  const query = parseQuery(historyQuerySchema, req.query);
  sendSuccess(res, await increaseService.listRentHistory(user.id, query));
}
