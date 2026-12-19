import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';

export const TENANCY_STATUSES = ['active', 'ended'] as const;
export type TenancyStatus = (typeof TENANCY_STATUSES)[number];

const renewalSchema = new Schema(
  {
    renewedAt: { type: Date, required: true },
    previousLeaseEndDate: { type: Date, default: null },
    newLeaseEndDate: { type: Date, required: true },
    previousRentPaisa: { type: Number, required: true },
    newRentPaisa: { type: Number, required: true },
    notes: { type: String, trim: true, maxlength: 500, default: '' },
  },
  { _id: false },
);

const tenancySchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'Owner', required: true, index: true },
    tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    unitId: { type: Schema.Types.ObjectId, ref: 'RentalUnit', required: true, index: true },
    monthlyRentPaisa: { type: Number, required: true, min: 1 },
    dueDay: { type: Number, required: true, min: 1, max: 28, default: 5 },
    securityDepositPaisa: { type: Number, required: true, min: 0, default: 0 },
    moveInDate: { type: Date, required: true },
    leaseStartDate: { type: Date, required: true },
    leaseEndDate: { type: Date, default: null },
    status: { type: String, enum: [...TENANCY_STATUSES], required: true, default: 'active' },
    moveOutDate: { type: Date, default: null },
    endReason: { type: String, trim: true, maxlength: 300, default: '' },
    renewalHistory: { type: [renewalSchema], default: [] },
  },
  { timestamps: true },
);

// One active tenancy per unit and per tenant. Ended tenancies remain for history.
tenancySchema.index(
  { ownerId: 1, unitId: 1 },
  { unique: true, partialFilterExpression: { status: 'active' } },
);
tenancySchema.index(
  { ownerId: 1, tenantId: 1 },
  { unique: true, partialFilterExpression: { status: 'active' } },
);
tenancySchema.index({ ownerId: 1, status: 1 });

export type Tenancy = InferSchemaType<typeof tenancySchema>;
export type TenancyDocument = HydratedDocument<Tenancy>;

export const TenancyModel = model<Tenancy>('Tenancy', tenancySchema);
