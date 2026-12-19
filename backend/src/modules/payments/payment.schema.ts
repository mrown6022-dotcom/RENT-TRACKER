import { z } from 'zod';
import { isValidDateOnly } from '../../utils/dates.js';
import { paisaAmount } from '../units/unit.schema.js';
import { PAYMENT_METHODS } from './payment.model.js';
import { monthSchema } from '../rent/rent.schema.js';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'Invalid identifier');

export const dateOnlyFormSchema = z
  .string()
  .refine((value) => isValidDateOnly(value), 'Use a valid date in YYYY-MM-DD format');

const positivePaisa = paisaAmount.pipe(z.number().int().min(1, 'Amount must be greater than zero'));

export const createPaymentSchema = z.object({
  tenancyId: objectIdSchema,
  amountPaisa: positivePaisa,
  paidAt: dateOnlyFormSchema,
  method: z.enum(PAYMENT_METHODS),
  reference: z.string().trim().max(120).default(''),
  notes: z.string().trim().max(1000).default(''),
  billingMonth: monthSchema.optional(),
});

export const listPaymentsQuerySchema = z.object({
  tenancyId: objectIdSchema.optional(),
  tenantId: objectIdSchema.optional(),
  unitId: objectIdSchema.optional(),
  method: z.enum(PAYMENT_METHODS).optional(),
  from: dateOnlyFormSchema.optional(),
  to: dateOnlyFormSchema.optional(),
  search: z.string().trim().max(120).optional(),
});

export const reversePaymentSchema = z.object({
  reason: z.string().trim().min(2, 'A reason is required').max(300),
});

export const refundPaymentSchema = z.object({
  amountPaisa: positivePaisa,
  reason: z.string().trim().min(2, 'A reason is required').max(300),
  date: dateOnlyFormSchema.optional(),
});

export const correctPaymentSchema = z
  .object({
    reason: z.string().trim().min(2, 'A reason is required').max(300),
    amountPaisa: positivePaisa.optional(),
    paidAt: dateOnlyFormSchema.optional(),
    method: z.enum(PAYMENT_METHODS).optional(),
    reference: z.string().trim().max(120).optional(),
    notes: z.string().trim().max(1000).optional(),
  })
  .refine(
    (data) =>
      data.amountPaisa !== undefined ||
      data.paidAt !== undefined ||
      data.method !== undefined ||
      data.reference !== undefined ||
      data.notes !== undefined,
    'Provide at least one field to correct',
  );

export const allocatePaymentSchema = z
  .object({
    invoiceId: objectIdSchema.optional(),
    billingMonth: monthSchema.optional(),
    amountPaisa: positivePaisa.optional(),
  })
  .refine((data) => Boolean(data.invoiceId) !== Boolean(data.billingMonth), 'Choose an invoice or a billing month');

export const deallocateSchema = z.object({
  reason: z.string().trim().min(2, 'A reason is required').max(300),
});

export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;
export type ListPaymentsQuery = z.infer<typeof listPaymentsQuerySchema>;
export type ReversePaymentInput = z.infer<typeof reversePaymentSchema>;
export type RefundPaymentInput = z.infer<typeof refundPaymentSchema>;
export type CorrectPaymentInput = z.infer<typeof correctPaymentSchema>;
export type AllocatePaymentInput = z.infer<typeof allocatePaymentSchema>;
export type DeallocateInput = z.infer<typeof deallocateSchema>;
