import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';

export const PAYMENT_METHODS = [
  'cash',
  'bank_transfer',
  'easypaisa',
  'jazzcash',
  'cheque',
  'other',
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

const paymentHistorySchema = new Schema(
  {
    action: {
      type: String,
      enum: ['corrected', 'reversed', 'refunded', 'deallocation'],
      required: true,
    },
    reason: { type: String, required: true, trim: true, maxlength: 300 },
    before: { type: Schema.Types.Mixed, default: null },
    after: { type: Schema.Types.Mixed, default: null },
    at: { type: Date, required: true, default: Date.now },
  },
  { _id: true },
);

const refundSchema = new Schema(
  {
    amountPaisa: { type: Number, required: true, min: 1 },
    reason: { type: String, required: true, trim: true, maxlength: 300 },
    date: { type: Date, required: true },
    createdAt: { type: Date, required: true, default: Date.now },
  },
  { _id: true },
);

const paymentSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'Owner', required: true, index: true },
    receiptNumber: { type: String, required: true, unique: true, maxlength: 40 },
    tenancyId: { type: Schema.Types.ObjectId, ref: 'Tenancy', required: true, index: true },
    tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    unitId: { type: Schema.Types.ObjectId, ref: 'RentalUnit', required: true, index: true },
    amountPaisa: { type: Number, required: true, min: 1 },
    paidAt: { type: Date, required: true },
    method: { type: String, enum: [...PAYMENT_METHODS], required: true },
    reference: { type: String, trim: true, maxlength: 120, default: '' },
    notes: { type: String, trim: true, maxlength: 1000, default: '' },
    refundedPaisa: { type: Number, required: true, min: 0, default: 0 },
    refunds: { type: [refundSchema], default: [] },
    reversedAt: { type: Date, default: null },
    reversalReason: { type: String, trim: true, maxlength: 300, default: '' },
    history: { type: [paymentHistorySchema], default: [] },
  },
  { timestamps: true },
);

paymentSchema.index({ ownerId: 1, paidAt: -1 });
paymentSchema.index({ ownerId: 1, tenancyId: 1 });

export type Payment = InferSchemaType<typeof paymentSchema>;
export type PaymentDocument = HydratedDocument<Payment>;

export const PaymentModel = model<Payment>('Payment', paymentSchema);
