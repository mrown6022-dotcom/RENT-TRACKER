import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';

export const INCREASE_TYPES = ['percentage', 'fixed'] as const;
export type IncreaseType = (typeof INCREASE_TYPES)[number];

export const INCREASE_FREQUENCIES = ['monthly', 'quarterly', 'semi_annual', 'yearly', 'custom'] as const;
export type IncreaseFrequency = (typeof INCREASE_FREQUENCIES)[number];

export const APPROVAL_MODES = ['automatic', 'confirm'] as const;
export type ApprovalMode = (typeof APPROVAL_MODES)[number];

const policySchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'Owner', required: true, index: true },
    tenancyId: { type: Schema.Types.ObjectId, ref: 'Tenancy', required: true },
    tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true },
    unitId: { type: Schema.Types.ObjectId, ref: 'RentalUnit', required: true },
    enabled: { type: Boolean, required: true, default: true },
    increaseType: { type: String, enum: [...INCREASE_TYPES], required: true },
    /**
     * When increaseType is "percentage": percent value (e.g. 10 = 10%).
     * When increaseType is "fixed": integer paisa added to the monthly rent.
     */
    increaseValue: { type: Number, required: true, min: 0.01 },
    frequency: { type: String, enum: [...INCREASE_FREQUENCIES], required: true },
    customIntervalMonths: { type: Number, min: 1, max: 120, default: null },
    startDate: { type: Date, required: true },
    approvalMode: { type: String, enum: [...APPROVAL_MODES], required: true, default: 'automatic' },
    reminderEnabled: { type: Boolean, required: true, default: true },
    nextEffectiveDate: { type: Date, default: null },
    lastAppliedEffectiveDate: { type: Date, default: null },
    appliedCount: { type: Number, required: true, min: 0, default: 0 },
  },
  { timestamps: true },
);

policySchema.index({ tenancyId: 1 }, { unique: true });
policySchema.index({ ownerId: 1, enabled: 1, nextEffectiveDate: 1 });

export type RentIncreasePolicy = InferSchemaType<typeof policySchema>;
export type RentIncreasePolicyDocument = HydratedDocument<RentIncreasePolicy>;

export const RentIncreasePolicyModel = model<RentIncreasePolicy>(
  'RentIncreasePolicy',
  policySchema,
);
