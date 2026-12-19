import type { Request, Response } from 'express';
import { ApiError } from '../../utils/ApiError.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { readParam } from '../../utils/params.js';
import { zodIssuesToFields } from '../../utils/zodFields.js';
import { getAuthUser } from '../auth/auth.helpers.js';
import * as rentService from './rent.service.js';
import {
  adjustInvoiceSchema,
  createInvoiceSchema,
  generateInvoicesSchema,
  listInvoicesQuerySchema,
} from './rent.schema.js';

export async function listInvoices(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  const parsed = listInvoicesQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Validation failed', zodIssuesToFields(parsed.error));
  }
  sendSuccess(res, await rentService.listInvoices(user.id, parsed.data));
}

export async function getInvoice(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(res, await rentService.getInvoiceById(user.id, readParam(req.params.id)));
}

export async function generateInvoices(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  const input = generateInvoicesSchema.parse(req.body);
  sendSuccess(res, await rentService.generateInvoicesForMonth(user.id, input.billingMonth));
}

export async function createInvoice(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  const input = createInvoiceSchema.parse(req.body);
  const invoice = await rentService.createManualInvoice(user.id, input);
  res.status(201).json({ success: true, data: invoice });
}

export async function adjustInvoice(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  const input = adjustInvoiceSchema.parse(req.body);
  sendSuccess(res, await rentService.adjustInvoice(user.id, readParam(req.params.id), input));
}
