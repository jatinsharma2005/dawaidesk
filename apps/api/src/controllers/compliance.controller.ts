import type { Request, Response } from 'express';
import { hasPermission } from '../config/permissions';
import { ComplianceItem, DrugLicence, Pharmacist } from '../models';
import { recordAudit } from '../services/audit.service';
import { getComplianceReport } from '../services/compliance.service';
import { publicLicence, publicPharmacist, publicPharmacy } from '../services/serializers';
import { getPublicPharmacy, getUserPharmacy } from '../services/tenant.service';
import { ApiError } from '../utils/ApiError';
import { sendSuccess } from '../utils/response';
import { CONFIG_FIELDS } from '../validators/misc.validators';

/** Public compliance & transparency summary (no private notes or internal checklists). */
export async function getPublicCompliance(_req: Request, res: Response) {
  const pharmacy = await getPublicPharmacy();
  const [licences, pharmacists, report] = await Promise.all([
    DrugLicence.find({ pharmacy: pharmacy._id, isPublished: true }).sort({ createdAt: 1 }).lean(),
    Pharmacist.find({ pharmacy: pharmacy._id, isPublished: true }).sort({ isPrimary: -1, createdAt: 1 }).lean(),
    getComplianceReport(pharmacy),
  ]);

  return sendSuccess(res, {
    pharmacy: publicPharmacy(pharmacy),
    licences: licences.map(publicLicence),
    pharmacists: pharmacists.map(publicPharmacist),
    inventory: report.inventory,
    disclosureStandards: report.items
      .filter((i) => i.enabled && i.status !== 'not_applicable')
      .map((i) => ({
        key: i.key,
        title: i.title,
        group: i.group,
        requirementLevel: i.requirementLevel,
        sourceVerification: i.sourceVerification,
        legalReference: {
          sourceTitle: i.legalReference?.sourceTitle ?? '',
          authority: i.legalReference?.authority ?? '',
          orderNumber: i.legalReference?.orderNumber ?? '',
          applicability: i.legalReference?.applicability ?? '',
          notes: i.legalReference?.notes ?? '',
        },
      })),
  });
}

export async function getAdminCompliance(req: Request, res: Response) {
  const pharmacy = await getUserPharmacy(req);
  const report = await getComplianceReport(pharmacy);
  return sendSuccess(res, report);
}

export async function updateComplianceItem(req: Request, res: Response) {
  const item = await ComplianceItem.findOne({ _id: req.params.id, pharmacy: req.user!.pharmacyId });
  if (!item) throw ApiError.notFound('Compliance item not found.');

  const body = req.body as Record<string, unknown>;
  const touchesConfig = CONFIG_FIELDS.some((f) => body[f] !== undefined);
  if (touchesConfig && !hasPermission(req.user!.role, 'compliance:configure')) {
    throw ApiError.forbidden('Only the pharmacy owner can edit legal reference or requirement level settings.');
  }

  const changed: string[] = [];
  if (body.manualStatus !== undefined) {
    item.manualStatus = body.manualStatus as typeof item.manualStatus;
    changed.push('manualStatus');
  }
  if (body.adminNote !== undefined) {
    item.adminNote = String(body.adminNote);
    changed.push('adminNote');
  }
  if (body.enabled !== undefined) {
    item.enabled = Boolean(body.enabled);
    changed.push('enabled');
  }
  if (body.markReviewed) {
    item.lastReviewedAt = new Date();
    item.set('lastReviewedBy', req.user!.id);
    changed.push('lastReviewedAt');
  }
  if (body.requirementLevel !== undefined) {
    item.requirementLevel = body.requirementLevel as typeof item.requirementLevel;
    changed.push('requirementLevel');
  }
  if (body.sourceVerification !== undefined) {
    item.sourceVerification = body.sourceVerification as typeof item.sourceVerification;
    changed.push('sourceVerification');
  }
  if (body.reviewIntervalDays !== undefined) {
    item.reviewIntervalDays = Number(body.reviewIntervalDays);
    changed.push('reviewIntervalDays');
  }
  if (body.legalReference && typeof body.legalReference === 'object') {
    const existingRef = item.legalReference ? { ...item.legalReference } : {};
    item.set('legalReference', {
      ...existingRef,
      ...(body.legalReference as Record<string, unknown>),
    });
    changed.push('legalReference');
  }

  await item.save();

  if (changed.length) {
    await recordAudit(req, {
      action: 'compliance.updated',
      entity: 'compliance',
      entityId: String(item._id),
      summary: `Updated compliance item "${item.title}" (${changed.join(', ')})`,
      changes: changed,
    });
  }

  const pharmacy = await getUserPharmacy(req);
  const report = await getComplianceReport(pharmacy);
  const updatedItem = report.items.find((i) => i.id === String(item._id));
  return sendSuccess(res, { item: updatedItem, summary: report.summary });
}
