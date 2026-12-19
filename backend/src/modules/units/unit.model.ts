import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';

export const UNIT_FLOORS = ['ground', 'first', 'other'] as const;
export type UnitFloor = (typeof UNIT_FLOORS)[number];

const unitSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'Owner', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    unitNumber: { type: String, required: true, trim: true, maxlength: 40 },
    floor: { type: String, enum: [...UNIT_FLOORS], default: 'other' },
    monthlyRentPaisa: { type: Number, required: true, min: 0, default: 0 },
    dueDay: { type: Number, required: true, min: 1, max: 28, default: 5 },
    notes: { type: String, trim: true, maxlength: 1000, default: '' },
    isArchived: { type: Boolean, required: true, default: false },
    archivedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

unitSchema.index({ ownerId: 1, unitNumber: 1 }, { unique: true });
unitSchema.index({ ownerId: 1, isArchived: 1 });

export type RentalUnit = InferSchemaType<typeof unitSchema>;
export type RentalUnitDocument = HydratedDocument<RentalUnit>;

export const RentalUnitModel = model<RentalUnit>('RentalUnit', unitSchema);
