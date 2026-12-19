import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';

export const DEVICE_STATUSES = ['pending', 'approved', 'rejected', 'revoked'] as const;
export type DeviceStatus = (typeof DEVICE_STATUSES)[number];

const deviceSchema = new Schema({
  ownerId: { type: Schema.Types.ObjectId, ref: 'Owner', required: true, index: true },
  /** Client-generated persistent identifier (UUID stored on the device). */
  deviceId: { type: String, required: true, maxlength: 128 },
  name: { type: String, required: true, maxlength: 120 },
  userAgent: { type: String, default: '', maxlength: 512 },
  platform: { type: String, default: 'unknown', maxlength: 40 },
  status: { type: String, enum: [...DEVICE_STATUSES], required: true, default: 'pending', index: true },
  ip: { type: String, default: '', maxlength: 64 },
  approvedAt: { type: Date, default: null },
  revokedAt: { type: Date, default: null },
  lastActiveAt: { type: Date, default: null },
  createdAt: { type: Date, required: true, default: Date.now },
});

deviceSchema.index({ ownerId: 1, deviceId: 1 }, { unique: true });
deviceSchema.index({ ownerId: 1, status: 1 });

export type Device = InferSchemaType<typeof deviceSchema>;
export type DeviceDocument = HydratedDocument<Device>;

export const DeviceModel = model<Device>('Device', deviceSchema);
