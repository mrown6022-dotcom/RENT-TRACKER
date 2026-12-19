import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';

const rentInvoiceSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'Owner', required: true, index: true },
    tenancyId: { type: Schema.Types.ObjectId, ref: 'Tenancy', required: true, index: true },
    tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    unitId: { type: Schema.Types.ObjectId, ref: 'RentalUnit', required: true, index: true },
    /** Explicit billing month YYYY-MM in Asia/Karachi. */
    billingMonth: { type: String, required: true, match: /^\d{4}-(0[1-9]|1[0-2])$/ },
    expectedPaisa: { type: Number, required: true, min: 0 },
    paidPaisa: { type: Number, required: true, min: 0, default: 0 },
    dueDate: { type: Date, required: true },
    notes: { type: String, trim: true, maxlength: 500, default: '' },
    adjustmentReason: { type: String, trim: true, maxlength: 300, default: '' },
    createdAt: { type: Date, required: true, default: Date.now },
    updatedAt: { type: Date, required: true, default: Date.now },
  },
  { versionKey: false },
);

rentInvoiceSchema.index({ tenancyId: 1, billingMonth: 1 }, { unique: true });
rentInvoiceSchema.index({ ownerId: 1, billingMonth: 1 });
rentInvoiceSchema.index({ ownerId: 1, dueDate: 1 });

rentInvoiceSchema.pre('save', function () {
  this.updatedAt = new Date();
});

export type RentInvoice = InferSchemaType<typeof rentInvoiceSchema>;
export type RentInvoiceDocument = HydratedDocument<RentInvoice>;

export const RentInvoiceModel = model<RentInvoice>('RentInvoice', rentInvoiceSchema);
