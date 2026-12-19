import type { Request, Response } from 'express';
import { ApiError } from '../../utils/ApiError.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { readParam } from '../../utils/params.js';
import { zodIssuesToFields } from '../../utils/zodFields.js';
import { getAuthUser } from '../auth/auth.helpers.js';
import * as paymentService from './payment.service.js';
import {
  allocatePaymentSchema,
  correctPaymentSchema,
  createPaymentSchema,
  deallocateSchema,
  listPaymentsQuerySchema,
  refundPaymentSchema,
  reversePaymentSchema,
} from './payment.schema.js';
import { sendPaymentReceiptPdf } from './receipt.pdf.js';

function parseBody<T>(schema: { safeParse: (value: unknown) => { success: true; data: T } | { success: false; error: Parameters<typeof zodIssuesToFields>[0] } }, body: unknown): T {
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Validation failed', zodIssuesToFields(parsed.error));
  }
  return parsed.data;
}

export async function listPayments(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  const query = parseBody(listPaymentsQuerySchema, req.query);
  sendSuccess(res, await paymentService.listPayments(user.id, query));
}

export async function getPayment(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  sendSuccess(res, await paymentService.getPaymentById(user.id, readParam(req.params.id)));
}

export async function createPayment(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  const input = parseBody(createPaymentSchema, req.body);
  const payment = await paymentService.recordPayment(user.id, input);
  res.status(201).json({ success: true, data: payment });
}

export async function allocatePayment(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  const input = parseBody(allocatePaymentSchema, req.body);
  sendSuccess(
    res,
    await paymentService.allocatePayment(user.id, readParam(req.params.id), input),
  );
}

export async function removeAllocation(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  const input = parseBody(deallocateSchema, req.body);
  sendSuccess(
    res,
    await paymentService.removeAllocation(
      user.id,
      readParam(req.params.id),
      readParam(req.params.allocationId),
      input,
    ),
  );
}

export async function reversePayment(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  const input = parseBody(reversePaymentSchema, req.body);
  sendSuccess(res, await paymentService.reversePayment(user.id, readParam(req.params.id), input));
}

export async function refundPayment(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  const input = parseBody(refundPaymentSchema, req.body);
  sendSuccess(res, await paymentService.refundPayment(user.id, readParam(req.params.id), input));
}

export async function correctPayment(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  const input = parseBody(correctPaymentSchema, req.body);
  sendSuccess(res, await paymentService.correctPayment(user.id, readParam(req.params.id), input));
}

export async function downloadReceipt(req: Request, res: Response): Promise<void> {
  const user = getAuthUser(req);
  await sendPaymentReceiptPdf(user.id, readParam(req.params.id), res);
}
