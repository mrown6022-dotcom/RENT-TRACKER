import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';

const deductionSchema = new Schema(
  {
    amountPaisa: { type: Number, required: true, min: 1 },
    reason: { type: String, required: true, trim: true, maxlength: 300 },
    date: { type: Date, required: true },
    createdAt: { type: Date, required: true, default: Date.now },
  },
  { _id: true },
);

const refundSchema = new Schema(
  {
    amountPaisa: { type: Number, required: true, min: 1 },
    date: { type: Date, required: true },
    notes: { type: String, trim: true, maxlength: 300, default: '' },
    createdAt: { type: Date, required: true, default: Date.now },
  },
  { _id: true },
);

const depositSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'Owner', required: true, index: true },
    tenancyId: { type: Schema.Types.ObjectId, ref: 'Tenancy', required: true, unique: true },
    tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    unitId: { type: Schema.Types.ObjectId, ref: 'RentalUnit', required: true, index: true },
    initialAmountPaisa: { type: Number, required: true, min: 0 },
    receivedDate: { type: Date, required: true },
    balancePaisa: { type: Number, required: true, min: 0, default: 0 },
    deductions: { type: [deductionSchema], default: [] },
    refunds: { type: [refundSchema], default: [] },
  },
  { timestamps: true },
);

depositSchema.index({ ownerId: 1, createdAt: -1 });

export type Deposit = InferSchemaType<typeof depositSchema>;
export type DepositDocument = HydratedDocument<Deposit>;

export const DepositModel = model<Deposit>('Deposit', depositSchema);
