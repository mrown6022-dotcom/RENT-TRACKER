import { z } from 'zod';
import { isValidDateOnly } from '../../utils/dates.js';

const dateOnlyField = z
  .string()
  .refine((value) => isValidDateOnly(value), 'Use a valid date in YYYY-MM-DD format');

export const createExpenseSchema = z.object({
  category: z.enum([
    'maintenance',
    'repairs',
    'plumbing',
    'electricity',
    'water',
    'property_taxes',
    'renovation',
    'other',
  ]),
  amountPaisa: z.number().int().positive(),
  date: dateOnlyField,
  unitId: z.string().min(1).optional().nullable(),
  description: z.string().trim().max(500).optional(),
  receiptUrl: z.string().url().optional().nullable(),
});
export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;

export const updateExpenseSchema = z.object({
  category: z.enum([
    'maintenance',
    'repairs',
    'plumbing',
    'electricity',
    'water',
    'property_taxes',
    'renovation',
    'other',
  ]).optional(),
  amountPaisa: z.number().int().positive().optional(),
  date: dateOnlyField.optional(),
  unitId: z.string().min(1).optional().nullable(),
  description: z.string().trim().max(500).optional(),
  receiptUrl: z.string().url().optional().nullable(),
});
export type UpdateExpenseInput = z.infer<typeof updateExpenseSchema>;

export const listExpensesQuerySchema = z.object({
  category: z.string().optional(),
  unitId: z.string().optional(),
  from: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
  page: z.coerce.number().int().min(1).optional(),
});
export type ListExpensesQuery = z.infer<typeof listExpensesQuerySchema>;