import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';

export const SESSION_STATUS = ['active', 'revoked'] as const;

const sessionSchema = new Schema({
  ownerId: { type: Schema.Types.ObjectId, ref: 'Owner', required: true, index: true },
  deviceId: { type: String, required: true, maxlength: 128 },
  deviceName: { type: String, required: true, maxlength: 120 },
  userAgent: { type: String, default: '', maxlength: 512 },
  ip: { type: String, default: '', maxlength: 64 },
  /** bcrypt hash of the full refresh JWT - never the raw token. */
  refreshTokenHash: { type: String, required: true },
  expiresAt: { type: Date, required: true },
  revokedAt: { type: Date, default: null },
  replacedBySessionId: { type: Schema.Types.ObjectId, default: null },
  lastUsedAt: { type: Date, default: null },
  createdAt: { type: Date, required: true, default: Date.now },
});

sessionSchema.index({ ownerId: 1, revokedAt: 1 });
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type Session = InferSchemaType<typeof sessionSchema>;
export type SessionDocument = HydratedDocument<Session>;

export const SessionModel = model<Session>('Session', sessionSchema);
