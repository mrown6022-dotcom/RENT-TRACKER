import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';

export const TENANT_STATUSES = ['active', 'archived', 'deleted'] as const;

const tenantSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'Owner', required: true, index: true },
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    phone: { type: String, required: true, trim: true, maxlength: 30 },
    cnic: { type: String, trim: true, maxlength: 20, default: '' },
    emergencyContact: { type: String, trim: true, maxlength: 120, default: '' },
    notes: { type: String, trim: true, maxlength: 2000, default: '' },
    status: { type: String, enum: [...TENANT_STATUSES], required: true, default: 'active' },
    archivedAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

tenantSchema.index({ ownerId: 1, status: 1 });
tenantSchema.index({ ownerId: 1, fullName: 1 });

export type Tenant = InferSchemaType<typeof tenantSchema>;
export type TenantDocument = HydratedDocument<Tenant>;

export const TenantModel = model<Tenant>('Tenant', tenantSchema);
