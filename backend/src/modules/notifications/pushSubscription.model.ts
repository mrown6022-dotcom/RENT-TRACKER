import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';

const pushSubscriptionSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'Owner', required: true, index: true },
    endpoint: { type: String, required: true },
    p256dh: { type: String, required: true },
    auth: { type: String, required: true },
    userAgent: { type: String, default: '' },
    createdAt: { type: Date, required: true, default: Date.now },
  },
  { versionKey: false },
);

pushSubscriptionSchema.index({ ownerId: 1, endpoint: 1 }, { unique: true });

export type PushSubscription = InferSchemaType<typeof pushSubscriptionSchema>;
export type PushSubscriptionDocument = HydratedDocument<PushSubscription>;

export const PushSubscriptionModel = model<PushSubscription>('PushSubscription', pushSubscriptionSchema);