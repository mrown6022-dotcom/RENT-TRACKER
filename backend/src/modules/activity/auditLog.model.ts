import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';

const auditLogSchema = new Schema({
  ownerId: { type: Schema.Types.ObjectId, ref: 'Owner', required: true, index: true },
  action: { type: String, required: true, maxlength: 80 },
  entityType: { type: String, required: true, maxlength: 40 },
  entityId: { type: String, default: '' },
  summary: { type: String, required: true, maxlength: 300 },
  meta: { type: Schema.Types.Mixed, default: null },
  createdAt: { type: Date, required: true, default: Date.now },
});

auditLogSchema.index({ ownerId: 1, createdAt: -1 });
auditLogSchema.index({ ownerId: 1, entityType: 1, createdAt: -1 });

export type AuditLog = InferSchemaType<typeof auditLogSchema>;
export type AuditLogDocument = HydratedDocument<AuditLog>;

export const AuditLogModel = model<AuditLog>('AuditLog', auditLogSchema);
