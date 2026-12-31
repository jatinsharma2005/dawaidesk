import type { Response } from 'express';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/** All successful responses share the shape { success: true, data, meta? }. */
export function sendSuccess<T>(res: Response, data: T, status = 200, meta?: Record<string, unknown>) {
  return res.status(status).json(meta ? { success: true, data, meta } : { success: true, data });
}

export function sendPaginated<T>(res: Response, data: T[], meta: PaginationMeta, extra?: Record<string, unknown>) {
  return res.status(200).json({ success: true, data, meta: { ...meta, ...extra } });
}

export function buildPaginationMeta(page: number, limit: number, total: number): PaginationMeta {
  return { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}
