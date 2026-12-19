import { z } from 'zod';
import { UNIT_FLOORS } from './unit.model.js';
import { isValidDateOnly } from '../../utils/dates.js';

export const paisaAmount = z
  .number()
  .int('Amount must be in integer paisa')
  .min(0, 'Amount cannot be negative')
  .max(100_000_000_000_00);

export const dateOnlySchema = z
  .string()
  .refine((value) => isValidDateOnly(value), 'Use a valid date in YYYY-MM-DD format');

export const unitNumberSchema = z.string().trim().min(1, 'Unit number is required').max(40);
export const dueDaySchema = z.number().int().min(1).max(28);

export const createUnitSchema = z.object({
  name: z.string().trim().min(2, 'Unit name is required').max(80),
  unitNumber: unitNumberSchema,
  floor: z.enum(UNIT_FLOORS).default('other'),
  monthlyRentPaisa: paisaAmount.default(0),
  dueDay: dueDaySchema.default(5),
  notes: z.string().trim().max(1000).default(''),
});

export const updateUnitSchema = z
  .object({
    name: z.string().trim().min(2, 'Unit name is required').max(80).optional(),
    unitNumber: unitNumberSchema.optional(),
    floor: z.enum(UNIT_FLOORS).optional(),
    monthlyRentPaisa: paisaAmount.optional(),
    dueDay: dueDaySchema.optional(),
    notes: z.string().trim().max(1000).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, 'Provide at least one field to update');

export const listUnitsQuerySchema = z.object({
  includeArchived: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => value === 'true'),
  status: z.enum(['occupied', 'vacant']).optional(),
});

export type CreateUnitInput = z.infer<typeof createUnitSchema>;
export type UpdateUnitInput = z.infer<typeof updateUnitSchema>;
export type ListUnitsQuery = z.infer<typeof listUnitsQuerySchema>;
