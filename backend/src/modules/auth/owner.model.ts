import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';

const ownerSchema = new Schema({
  /** Singleton guard: exactly one document may use this key. */
  ownerKey: { type: String, required: true, unique: true, immutable: true, default: 'owner' },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  passwordHash: { type: String, required: true },
  recoveryKeyHash: { type: String, required: true },
  failedLoginAttempts: { type: Number, required: true, default: 0 },
  lockUntil: { type: Date, default: null },
  lastLoginAt: { type: Date, default: null },
  createdAt: { type: Date, required: true, default: Date.now },
});

export type Owner = InferSchemaType<typeof ownerSchema>;
export type OwnerDocument = HydratedDocument<Owner>;

export const OwnerModel = model<Owner>('Owner', ownerSchema);
