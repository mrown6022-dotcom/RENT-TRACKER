import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';

export const LOGIN_EVENTS = [
  'setup_completed',
  'login_success',
  'login_failed',
  'login_pending',
  'device_approved',
  'device_rejected',
  'device_blocked',
  'device_revoked',
  'logout',
  'refresh_reuse_detected',
  'password_changed',
  'recovery_key_rotated',
  'recovery_failed',
  'account_recovered',
  'sessions_revoked',
] as const;

export type LoginEvent = (typeof LOGIN_EVENTS)[number];

const loginLogSchema = new Schema({
  ownerId: { type: Schema.Types.ObjectId, ref: 'Owner', required: true, index: true },
  event: { type: String, enum: [...LOGIN_EVENTS], required: true },
  deviceId: { type: String, default: '', maxlength: 128 },
  deviceName: { type: String, default: '', maxlength: 120 },
  ip: { type: String, default: '', maxlength: 64 },
  userAgent: { type: String, default: '', maxlength: 512 },
  detail: { type: String, default: '', maxlength: 300 },
  createdAt: { type: Date, required: true, default: Date.now },
});

loginLogSchema.index({ ownerId: 1, createdAt: -1 });
// Keep login history for 180 days.
loginLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 15_552_000 });

export type LoginLog = InferSchemaType<typeof loginLogSchema>;
export type LoginLogDocument = HydratedDocument<LoginLog>;

export const LoginLogModel = model<LoginLog>('LoginLog', loginLogSchema);
