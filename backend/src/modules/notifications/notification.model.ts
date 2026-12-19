import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';

export const NOTIFICATION_TYPES = [
  'rent_reminder',
  'rent_due',
  'rent_overdue',
  'partial_payment',
  'rent_increase',
  'lease_expiry',
  'login_request',
  'device_status',
  'monthly_summary',
  'backup_failure',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

const notificationSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'Owner', required: true, index: true },
    type: { type: String, enum: [...NOTIFICATION_TYPES], required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    message: { type: String, required: true, trim: true, maxlength: 600 },
    link: { type: String, trim: true, maxlength: 300, default: '' },
    readAt: { type: Date, default: null },
    /** Idempotency key for scheduled reminders (unique when present). */
    dedupeKey: { type: String, default: undefined },
    createdAt: { type: Date, required: true, default: Date.now },
  },
  { versionKey: false },
);

notificationSchema.index({ ownerId: 1, createdAt: -1 });
notificationSchema.index({ ownerId: 1, readAt: 1 });
notificationSchema.index({ dedupeKey: 1 }, { unique: true, sparse: true });

export type Notification = InferSchemaType<typeof notificationSchema>;
export type NotificationDocument = HydratedDocument<Notification>;

export const NotificationModel = model<Notification>('Notification', notificationSchema);
