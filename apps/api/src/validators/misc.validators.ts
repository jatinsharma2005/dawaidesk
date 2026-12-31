import { z } from 'zod';
import { MANUAL_STATUSES, REQUIREMENT_LEVELS, SOURCE_VERIFICATION } from '../models/ComplianceItem';
import { optionalText } from '../utils/sanitize';

export const complianceUpdateSchema = z.object({
  manualStatus: z.enum(MANUAL_STATUSES).optional(),
  adminNote: optionalText(1000),
  enabled: z.boolean().optional(),
  markReviewed: z.boolean().optional(),
  // Owner-only configuration fields:
  requirementLevel: z.enum(REQUIREMENT_LEVELS).optional(),
  sourceVerification: z.enum(SOURCE_VERIFICATION).optional(),
  reviewIntervalDays: z.number().int().min(0).max(365).optional(),
  legalReference: z
    .object({
      sourceTitle: optionalText(300),
      authority: optionalText(200),
      orderNumber: optionalText(120),
      publicationDate: optionalText(60),
      effectiveDate: optionalText(60),
      applicability: optionalText(300),
      requirementText: optionalText(2000),
      url: optionalText(500),
      notes: optionalText(1000),
    })
    .optional(),
});

export const CONFIG_FIELDS = ['requirementLevel', 'sourceVerification', 'reviewIntervalDays', 'legalReference'] as const;

export const auditQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  entity: z.string().trim().max(60).optional(),
  action: z.string().trim().max(80).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

export const qrGenerateSchema = z.object({
  size: z.number().int().min(128).max(2048).default(1024),
  margin: z.number().int().min(0).max(8).default(2),
});
