import { z } from 'zod';
import { isValidDateOnly } from '../../utils/dates.js';
import { APPROVAL_MODES, INCREASE_FREQUENCIES, INCREASE_TYPES } from './rentIncreasePolicy.model.js';

const dateOnlyField = z
  .string()
  .refine((value) => isValidDateOnly(value), 'Use a valid date in YYYY-MM-DD format');

function refineIncreaseValue(
  value: { increaseType: 'percentage' | 'fixed'; increaseValue: number },
  ctx: z.RefinementCtx,
): void {
  if (value.increaseType === 'percentage') {
    if (value.increaseValue < 0.01) {
      ctx.addIssue({
        code: 'custom',
        path: ['increaseValue'],
        message: 'Percentage must be at least 0.01%',
      });
    }
    if (value.increaseValue > 1000) {
      ctx.addIssue({
        code: 'custom',
        path: ['increaseValue'],
        message: 'Percentage cannot exceed 1000%',
      });
    }
    const scaled = value.increaseValue * 100;
    if (Math.abs(scaled - Math.round(scaled)) > 1e-6) {
      ctx.addIssue({
        code: 'custom',
        path: ['increaseValue'],
        message: 'Percentage can have at most 2 decimal places',
      });
    }
  } else {
    if (!Number.isInteger(value.increaseValue)) {
      ctx.addIssue({
        code: 'custom',
        path: ['increaseValue'],
        message: 'Fixed increase must be a whole amount in paisa',
      });
    }
    if (value.increaseValue > 10_000_000_000) {
      ctx.addIssue({
        code: 'custom',
        path: ['increaseValue'],
        message: 'Fixed increase is too large',
      });
    }
  }
}

function refineCustomInterval(
  value: { frequency: string; customIntervalMonths?: number | null },
  ctx: z.RefinementCtx,
): void {
  if (value.frequency === 'custom' && !value.customIntervalMonths) {
    ctx.addIssue({
      code: 'custom',
      path: ['customIntervalMonths'],
      message: 'Custom frequency requires customIntervalMonths',
    });
  }
}

export const upsertPolicySchema = z
  .object({
    enabled: z.boolean().default(true),
    increaseType: z.enum(INCREASE_TYPES),
    increaseValue: z.number({ message: 'Enter the increase amount' }).positive('Increase value must be greater than zero'),
    frequency: z.enum(INCREASE_FREQUENCIES),
    customIntervalMonths: z
      .number()
      .int('Interval must be a whole number of months')
      .min(1, 'Interval must be at least 1 month')
      .max(120, 'Interval cannot exceed 120 months')
      .nullable()
      .optional(),
    startDate: dateOnlyField,
    approvalMode: z.enum(APPROVAL_MODES).default('automatic'),
    reminderEnabled: z.boolean().default(true),
  })
  .superRefine((value, ctx) => {
    refineIncreaseValue(value, ctx);
    refineCustomInterval(value, ctx);
  });

export type UpsertPolicyInput = z.infer<typeof upsertPolicySchema>;

export const previewQuerySchema = z.object({
  tenancyId: z.string().min(1, 'tenancyId is required'),
  increaseType: z.enum(INCREASE_TYPES).optional(),
  increaseValue: z
    .string()
    .regex(/^\d+(\.\d{1,2})?$/, 'increaseValue must be a positive number with up to 2 decimals')
    .optional(),
  frequency: z.enum(INCREASE_FREQUENCIES).optional(),
  customIntervalMonths: z.string().regex(/^\d+$/, 'customIntervalMonths must be a whole number').optional(),
  startDate: dateOnlyField.optional(),
  approvalMode: z.enum(APPROVAL_MODES).optional(),
  reminderEnabled: z.enum(['true', 'false']).optional(),
});
export type PreviewQuery = z.infer<typeof previewQuerySchema>;

export const applyIncreaseSchema = z.object({
  newRentPaisa: z.number().int('Rent must be an integer amount in paisa').min(1, 'Rent must be greater than zero').max(100_000_000_000_00).optional(),
  note: z.string().trim().max(300).optional(),
});
export type ApplyIncreaseInput = z.infer<typeof applyIncreaseSchema>;

export const manualAdjustmentSchema = z.object({
  newRentPaisa: z.number().int('Rent must be an integer amount in paisa').min(1, 'Rent must be greater than zero').max(100_000_000_000_00),
  effectiveDate: dateOnlyField.optional(),
  reason: z.string().trim().min(2, 'A reason is required').max(300),
});
export type ManualAdjustmentInput = z.infer<typeof manualAdjustmentSchema>;

export const historyQuerySchema = z.object({
  tenancyId: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
});
export type HistoryQuery = z.infer<typeof historyQuerySchema>;
