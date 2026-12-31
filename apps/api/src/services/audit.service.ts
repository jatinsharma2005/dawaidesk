import type { Request } from 'express';
import { AuditLog } from '../models';

export interface AuditEntry {
  action: string;
  entity: string;
  entityId?: string | null;
  summary: string;
  changes?: string[];
}

/** Appends an immutable audit record attributed to the signed-in user. */
export async function recordAudit(
  req: Request,
  entry: AuditEntry,
  actor?: { id: string; name: string; email: string; role: string; pharmacyId: string },
): Promise<void> {
  const user = actor ?? req.user;
  if (!user) return;
  await AuditLog.create({
    pharmacy: user.pharmacyId,
    user: user.id,
    userName: user.name,
    userEmail: user.email,
    userRole: user.role,
    action: entry.action,
    entity: entry.entity,
    entityId: entry.entityId ?? null,
    summary: entry.summary.slice(0, 500),
    changes: (entry.changes ?? []).slice(0, 50),
    ip: req.ip ?? '',
    userAgent: (req.get('user-agent') ?? '').slice(0, 300),
  });
}

/** Lists top-level field names whose values differ between two plain objects. */
export function diffFields(before: Record<string, unknown>, patch: Record<string, unknown>): string[] {
  return Object.keys(patch).filter((key) => {
    if (patch[key] === undefined) return false;
    return JSON.stringify(before[key] ?? null) !== JSON.stringify(patch[key] ?? null);
  });
}
