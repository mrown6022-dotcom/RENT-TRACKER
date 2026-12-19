import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';

const generalSchema = new Schema(
  {
    applicationName: { type: String, trim: true, maxlength: 60, default: 'ROMA' },
    currency: { type: String, enum: ['PKR'], default: 'PKR' },
    timeZone: { type: String, enum: ['Asia/Karachi'], default: 'Asia/Karachi' },
    dateFormat: { type: String, enum: ['DD MMM YYYY', 'DD/MM/YYYY', 'YYYY-MM-DD'], default: 'DD MMM YYYY' },
    locale: { type: String, enum: ['en-PK', 'en-GB', 'ur-PK'], default: 'en-PK' },
    propertyAddress: { type: String, trim: true, maxlength: 300, default: '' },
  },
  { _id: false },
);

const rentSchema = new Schema(
  {
    defaultDueDay: { type: Number, min: 1, max: 28, default: 5 },
    gracePeriodDays: { type: Number, min: 0, max: 15, default: 0 },
    autoGenerateMonthlyInvoices: { type: Boolean, default: true },
    latePaymentTracking: { type: Boolean, default: true },
    advancePaymentEnabled: { type: Boolean, default: true },
  },
  { _id: false },
);

const notificationsSchema = new Schema(
  {
    rentReminderEnabled: { type: Boolean, default: true },
    rentReminderDaysBefore: { type: Number, min: 0, max: 30, default: 3 },
    dueDateReminderEnabled: { type: Boolean, default: true },
    overdueReminderEnabled: { type: Boolean, default: true },
    overdueReminderEveryDays: { type: Number, min: 1, max: 30, default: 3 },
    increaseReminderEnabled: { type: Boolean, default: true },
    increaseReminderDaysBefore: { type: Number, min: 1, max: 60, default: 7 },
    leaseExpiryReminderEnabled: { type: Boolean, default: true },
    leaseExpiryDaysBefore: { type: Number, min: 1, max: 180, default: 30 },
    monthlySummaryEnabled: { type: Boolean, default: true },
    loginRequestAlerts: { type: Boolean, default: true },
    emailNotificationsEnabled: { type: Boolean, default: false },
    browserNotificationsEnabled: { type: Boolean, default: false },
  },
  { _id: false },
);

const appearanceSchema = new Schema(
  {
    theme: { type: String, enum: ['system', 'light', 'dark'], default: 'system' },
    dashboardDensity: { type: String, enum: ['comfortable', 'compact'], default: 'comfortable' },
  },
  { _id: false },
);

const backupSchema = new Schema(
  {
    schedule: { type: String, enum: ['manual', 'daily', 'weekly'], default: 'manual' },
    retentionDays: { type: Number, min: 7, max: 365, default: 30 },
  },
  { _id: false },
);

const settingsSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'Owner', required: true, unique: true },
    general: { type: generalSchema, default: () => ({}) },
    rent: { type: rentSchema, default: () => ({}) },
    notifications: { type: notificationsSchema, default: () => ({}) },
    appearance: { type: appearanceSchema, default: () => ({}) },
    backup: { type: backupSchema, default: () => ({}) },
  },
  { timestamps: true, minimize: false },
);

export type Settings = InferSchemaType<typeof settingsSchema>;
export type SettingsDocument = HydratedDocument<Settings>;

export const SettingsModel = model<Settings>('Settings', settingsSchema);
