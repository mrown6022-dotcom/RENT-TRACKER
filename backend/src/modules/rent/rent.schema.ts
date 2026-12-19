import { z } from 'zod';
import { isValidMonth } from '../../utils/dates.js';
import { paisaAmount } from '../units/unit.schema.js';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'Invalid identifier');

export const monthSchema = z
  .string()
  .refine((value) => isValidMonth(value), 'Use a valid billing month in YYYY-MM format');

export const listInvoicesQuerySchema = z.object({
  month: monthSchema.optional(),
  year: z
    .string()
    .regex(/^\d{4}$/, 'Use a four-digit year')
    .optional(),
  status: z.enum(['pending', 'partial', 'overdue', 'paid']).optional(),
  tenancyId: objectIdSchema.optional(),
  unitId: objectIdSchema.optional(),
  tenantId: objectIdSchema.optional(),
});

export const generateInvoicesSchema = z.object({
  billingMonth: monthSchema,
});

export const createInvoiceSchema = z.object({
  tenancyId: objectIdSchema,
  billingMonth: monthSchema,
  notes: z.string().trim().max(500).default(''),
});

export const adjustInvoiceSchema = z.object({
  expectedPaisa: paisaAmount,
  reason: z.string().trim().min(2, 'A reason is required').max(300),
});

export type ListInvoicesQuery = z.infer<typeof listInvoicesQuerySchema>;
export type GenerateInvoicesInput = z.infer<typeof generateInvoicesSchema>;
export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;
export type AdjustInvoiceInput = z.infer<typeof adjustInvoiceSchema>;
