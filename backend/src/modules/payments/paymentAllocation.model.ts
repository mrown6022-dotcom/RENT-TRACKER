import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';

const paymentAllocationSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'Owner', required: true, index: true },
    paymentId: { type: Schema.Types.ObjectId, ref: 'Payment', required: true, index: true },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'RentInvoice', required: true, index: true },
    tenancyId: { type: Schema.Types.ObjectId, ref: 'Tenancy', required: true, index: true },
    amountPaisa: { type: Number, required: true, min: 1 },
    status: { type: String, enum: ['active', 'reversed'], required: true, default: 'active' },
    reversedAt: { type: Date, default: null },
    reason: { type: String, trim: true, maxlength: 300, default: '' },
  },
  { timestamps: true },
);

// One active allocation per payment + invoice prevents duplicate allocation.
paymentAllocationSchema.index(
  { paymentId: 1, invoiceId: 1 },
  { unique: true, partialFilterExpression: { status: 'active' } },
);
paymentAllocationSchema.index({ invoiceId: 1, status: 1 });

export type PaymentAllocation = InferSchemaType<typeof paymentAllocationSchema>;
export type PaymentAllocationDocument = HydratedDocument<PaymentAllocation>;

export const PaymentAllocationModel = model<PaymentAllocation>(
  'PaymentAllocation',
  paymentAllocationSchema,
);
