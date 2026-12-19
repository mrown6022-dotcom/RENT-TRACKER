import type { Types } from 'mongoose';
import { AuditLogModel } from '../modules/activity/auditLog.model.js';
import { assertObjectId } from './objectId.js';

export interface AuditInput {
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
  meta?: Record<string, unknown> | null;
}

/** Record an owner-scoped change-history entry. Never throws to callers. */
export async function logAudit(ownerId: string | Types.ObjectId, input: AuditInput): Promise<void> {
  try {
    await AuditLogModel.create({
      ownerId: assertObjectId(ownerId.toString(), 'Owner not found'),
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? '',
      summary: input.summary,
      meta: input.meta ?? null,
    });
  } catch (error) {
    console.error('[audit] failed to write audit log', error);
  }
}
