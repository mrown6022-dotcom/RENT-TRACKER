import { z } from 'zod';
import {
  dateOnlySchema,
  dueDaySchema,
  paisaAmount,
} from '../units/unit.schema.js';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'Invalid identifier');

export const createTenancySchema = z.object({
  tenantId: objectIdSchema,
  unitId: objectIdSchema,
  monthlyRentPaisa: paisaAmount.pipe(z.number().int().min(1, 'Monthly rent must be greater than zero')),
  dueDay: dueDaySchema.optional(),
  securityDepositPaisa: paisaAmount.default(0),
  moveInDate: dateOnlySchema,
  leaseStartDate: dateOnlySchema.optional(),
  leaseEndDate: dateOnlySchema.nullable().optional(),
});

export const renewTenancySchema = z.object({
  leaseEndDate: dateOnlySchema,
  newMonthlyRentPaisa: paisaAmount.pipe(z.number().int().min(1)).optional(),
  notes: z.string().trim().max(500).default(''),
});

export const endTenancySchema = z.object({
  moveOutDate: dateOnlySchema,
  reason: z.string().trim().max(300).default(''),
});

export const listTenanciesQuerySchema = z.object({
  status: z.enum(['active', 'ended']).optional(),
  tenantId: objectIdSchema.optional(),
  unitId: objectIdSchema.optional(),
});

export type CreateTenancyInput = z.infer<typeof createTenancySchema>;
export type RenewTenancyInput = z.infer<typeof renewTenancySchema>;
export type EndTenancyInput = z.infer<typeof endTenancySchema>;
export type ListTenanciesQuery = z.infer<typeof listTenanciesQuerySchema>;
