import { z } from 'zod';
import { dateOnlySchema, dueDaySchema, paisaAmount } from '../units/unit.schema.js';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'Invalid identifier');

export const tenantProfileFields = {
  fullName: z.string().trim().min(2, 'Tenant full name is required').max(120),
  phone: z.string().trim().min(3, 'Phone number is required').max(30),
  cnic: z.string().trim().max(20).default(''),
  emergencyContact: z.string().trim().max(120).default(''),
  notes: z.string().trim().max(2000).default(''),
};

export const createTenantSchema = z.object({
  ...tenantProfileFields,
  unitId: objectIdSchema,
  monthlyRentPaisa: paisaAmount.pipe(z.number().int().min(1, 'Monthly rent must be greater than zero')),
  dueDay: dueDaySchema.optional(),
  securityDepositPaisa: paisaAmount.default(0),
  moveInDate: dateOnlySchema,
  leaseStartDate: dateOnlySchema.optional(),
  leaseEndDate: dateOnlySchema.nullable().optional(),
});

export const updateTenantSchema = z
  .object({
    fullName: tenantProfileFields.fullName.optional(),
    phone: tenantProfileFields.phone.optional(),
    cnic: z.string().trim().max(20).optional(),
    emergencyContact: z.string().trim().max(120).optional(),
    notes: z.string().trim().max(2000).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, 'Provide at least one field to update');

export const archiveTenantSchema = z.object({
  moveOutDate: dateOnlySchema.optional(),
  reason: z.string().trim().max(300).default(''),
});

export const listTenantsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: z.enum(['active', 'archived']).optional(),
  unitId: objectIdSchema.optional(),
});

export type CreateTenantInput = z.infer<typeof createTenantSchema>;
export type UpdateTenantInput = z.infer<typeof updateTenantSchema>;
export type ArchiveTenantInput = z.infer<typeof archiveTenantSchema>;
export type ListTenantsQuery = z.infer<typeof listTenantsQuerySchema>;
