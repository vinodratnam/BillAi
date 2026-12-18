import { AuditLog } from '../models/AuditLog.js';

/**
 * Records an immutable audit trail entry for business-critical actions.
 */
export async function recordAuditLog({ entityType, entityId, action, performedBy, metadata = {} }) {
  return AuditLog.create({
    entityType,
    entityId,
    action,
    performedBy,
    metadata,
  });
}
