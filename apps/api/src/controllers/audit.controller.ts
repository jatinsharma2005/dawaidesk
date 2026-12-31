import type { Request, Response } from 'express';
import { trusted, type FilterQuery } from 'mongoose';
import { AuditLog, type AuditLogAttrs } from '../models';
import { getQuery } from '../middleware/validate';
import { buildPaginationMeta, sendPaginated } from '../utils/response';
import type { auditQuerySchema } from '../validators/misc.validators';

export async function listAuditLogs(req: Request, res: Response) {
  const query = getQuery<typeof auditQuerySchema>(req);
  const filter: FilterQuery<AuditLogAttrs> = { pharmacy: req.user!.pharmacyId };

  if (query.entity) filter.entity = query.entity;
  if (query.action) filter.action = query.action;
  if (query.from || query.to) {
    filter.createdAt = trusted({
      ...(query.from ? { $gte: query.from } : {}),
      ...(query.to ? { $lte: query.to } : {}),
    });
  }

  const skip = (query.page - 1) * query.limit;
  const [logs, total, entities] = await Promise.all([
    AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(query.limit).lean(),
    AuditLog.countDocuments(filter),
    AuditLog.distinct('entity', { pharmacy: req.user!.pharmacyId }),
  ]);

  return sendPaginated(
    res,
    logs.map((l) => ({
      id: String(l._id),
      userId: l.user ? String(l.user) : null,
      userName: l.userName,
      userEmail: l.userEmail,
      userRole: l.userRole,
      action: l.action,
      entity: l.entity,
      entityId: l.entityId ?? null,
      summary: l.summary,
      changes: l.changes ?? [],
      createdAt: l.createdAt,
    })),
    buildPaginationMeta(query.page, query.limit, total),
    { entities: (entities as string[]).sort() },
  );
}
