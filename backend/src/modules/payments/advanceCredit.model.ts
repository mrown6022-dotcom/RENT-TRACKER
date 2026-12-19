import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';

const advanceCreditSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'Owner', required: true, index: true },
    tenancyId: { type: Schema.Types.ObjectId, ref: 'Tenancy', required: true, unique: true, index: true },
    tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    unitId: { type: Schema.Types.ObjectId, ref: 'RentalUnit', required: true },
    balancePaisa: { type: Number, required: true, default: 0, min: 0 },
    history: [
      {
        _id: { type: Schema.Types.ObjectId, auto: true },
        type: { type: String, enum: ['credit', 'debit'], required: true },
        amountPaisa: { type: Number, required: true, min: 0 },
        description: { type: String, required: true, trim: true, maxlength: 500 },
        relatedPaymentId: { type: Schema.Types.ObjectId, ref: 'Payment' },
        relatedInvoiceId: { type: Schema.Types.ObjectId, ref: 'RentInvoice' },
        billingMonth: { type: String, match: /^\d{4}-(0[1-9]|1[0-2])$/ },
        createdAt: { type: Date, required: true, default: Date.now },
      },
    ],
    createdAt: { type: Date, required: true, default: Date.now },
    updatedAt: { type: Date, required: true, default: Date.now },
  },
  { versionKey: false },
);

advanceCreditSchema.index({ ownerId: 1, tenantId: 1 });
advanceCreditSchema.index({ ownerId: 1, unitId: 1 });

export type AdvanceCredit = InferSchemaType<typeof advanceCreditSchema>;
export type AdvanceCreditDocument = HydratedDocument<AdvanceCredit>;

export const AdvanceCreditModel = model<AdvanceCredit>('AdvanceCredit', advanceCreditSchema);