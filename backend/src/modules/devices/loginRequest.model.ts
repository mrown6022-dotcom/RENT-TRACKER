import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';

export const LOGIN_REQUEST_STATUSES = ['pending', 'approved', 'rejected', 'expired'] as const;
export type LoginRequestStatus = (typeof LOGIN_REQUEST_STATUSES)[number];

const loginRequestSchema = new Schema({
  ownerId: { type: Schema.Types.ObjectId, ref: 'Owner', required: true, index: true },
  deviceId: { type: String, required: true, maxlength: 128 },
  deviceName: { type: String, required: true, maxlength: 120 },
  userAgent: { type: String, default: '', maxlength: 512 },
  platform: { type: String, default: 'unknown', maxlength: 40 },
  ip: { type: String, default: '', maxlength: 64 },
  status: {
    type: String,
    enum: [...LOGIN_REQUEST_STATUSES],
    required: true,
    default: 'pending',
    index: true,
  },
  expiresAt: { type: Date, required: true },
  decidedAt: { type: Date, default: null },
  decidedByDeviceId: { type: String, default: null },
  createdAt: { type: Date, required: true, default: Date.now },
});

loginRequestSchema.index({ ownerId: 1, status: 1, expiresAt: 1 });
// Unanswered requests expire automatically.
loginRequestSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type LoginRequest = InferSchemaType<typeof loginRequestSchema>;
export type LoginRequestDocument = HydratedDocument<LoginRequest>;

export const LoginRequestModel = model<LoginRequest>('LoginRequest', loginRequestSchema);
