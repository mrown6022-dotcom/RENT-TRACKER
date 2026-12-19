import { z } from 'zod';

const generalSchema = z
  .object({
    applicationName: z.string().trim().min(1, 'Application name is required').max(60),
    currency: z.literal('PKR'),
    timeZone: z.literal('Asia/Karachi'),
    dateFormat: z.enum(['DD MMM YYYY', 'DD/MM/YYYY', 'YYYY-MM-DD']),
    locale: z.enum(['en-PK', 'en-GB', 'ur-PK']),
    propertyAddress: z.string().trim().max(300),
  })
  .partial()
  .strict();

const rentSchema = z
  .object({
    defaultDueDay: z.number().int('Due day must be a whole number').min(1, 'Due day must be 1-28').max(28, 'Due day must be 1-28'),
    gracePeriodDays: z.number().int().min(0, 'Grace period cannot be negative').max(15, 'Grace period cannot exceed 15 days'),
    autoGenerateMonthlyInvoices: z.boolean(),
    latePaymentTracking: z.boolean(),
    advancePaymentEnabled: z.boolean(),
  })
  .partial()
  .strict();

const notificationsSchema = z
  .object({
    rentReminderEnabled: z.boolean(),
    rentReminderDaysBefore: z.number().int().min(0).max(30),
    dueDateReminderEnabled: z.boolean(),
    overdueReminderEnabled: z.boolean(),
    overdueReminderEveryDays: z.number().int().min(1).max(30),
    increaseReminderEnabled: z.boolean(),
    increaseReminderDaysBefore: z.number().int().min(1).max(60),
    leaseExpiryReminderEnabled: z.boolean(),
    leaseExpiryDaysBefore: z.number().int().min(1).max(180),
    monthlySummaryEnabled: z.boolean(),
    loginRequestAlerts: z.boolean(),
    emailNotificationsEnabled: z.boolean(),
    browserNotificationsEnabled: z.boolean(),
  })
  .partial()
  .strict();

const appearanceSchema = z
  .object({
    theme: z.enum(['system', 'light', 'dark']),
    dashboardDensity: z.enum(['comfortable', 'compact']),
  })
  .partial()
  .strict();

const backupSchema = z
  .object({
    schedule: z.enum(['manual', 'daily', 'weekly']),
    retentionDays: z.number().int().min(7).max(365),
  })
  .partial()
  .strict();

export const updateSettingsSchema = z
  .object({
    general: generalSchema.optional(),
    rent: rentSchema.optional(),
    notifications: notificationsSchema.optional(),
    appearance: appearanceSchema.optional(),
    backup: backupSchema.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one settings section to update',
  });

export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;

export const settingsQuerySchema = z.object({}).strict();
