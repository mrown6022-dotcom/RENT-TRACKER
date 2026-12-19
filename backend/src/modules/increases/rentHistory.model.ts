import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';

export const RENT_HISTORY_REASONS = [
  'initial',
  'increase',
  'manual_adjustment',
  'renewal',
] as const;
export type RentHistoryReason = (typeof RENT_HISTORY_REASONS)[number];

const rentHistorySchema = new Schema({
  ownerId: { type: Schema.Types.ObjectId, ref: 'Owner', required: true, index: true },
  tenancyId: { type: Schema.Types.ObjectId, ref: 'Tenancy', required: true, index: true },
  previousRentPaisa: { type: Number, required: true, min: 0 },
  newRentPaisa: { type: Number, required: true, min: 1 },
  effectiveDate: { type: Date, required: true },
  reason: { type: String, enum: [...RENT_HISTORY_REASONS], required: true },
  note: { type: String, trim: true, maxlength: 300, default: '' },
  createdAt: { type: Date, required: true, default: Date.now },
});

rentHistorySchema.index({ ownerId: 1, tenancyId: 1, effectiveDate: -1 });

export type RentHistory = InferSchemaType<typeof rentHistorySchema>;
export type RentHistoryDocument = HydratedDocument<RentHistory>;

export const RentHistoryModel = model<RentHistory>('RentHistory', rentHistorySchema);
