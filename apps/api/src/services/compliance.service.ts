import { trusted, type Types } from 'mongoose';
import { COMPLIANCE_DEFINITIONS } from '../config/complianceDefinitions';
import {
  ComplianceItem,
  DrugLicence,
  InventoryItem,
  Pharmacist,
  type AutoCheck,
  type ComplianceItemDoc,
  type PharmacyDoc,
} from '../models';

export type ComplianceStatus = 'complete' | 'incomplete' | 'needs_review' | 'review_due' | 'not_applicable' | 'disabled';

export interface ComplianceContext {
  pharmacy: PharmacyDoc;
  publishedLicences: Array<{ licenceNumber: string; licenceType: string; licenceHolderName: string; premisesAddress: string; expiryDate?: Date | null }>;
  publishedPharmacists: Array<{
    fullName: string;
    photo?: unknown;
    registrationNumber: string;
    stateCouncil: string;
    registrationStatus: string;
    registrationValidUntil?: Date | null;
  }>;
  publishedInventoryCount: number;
  publishedWithDisclosureCount: number;
  now: Date;
}

export interface CheckResult {
  complete: boolean;
  missing: string[];
}

export async function loadComplianceContext(pharmacy: PharmacyDoc): Promise<ComplianceContext> {
  const pharmacyId = pharmacy._id;
  const [publishedLicences, publishedPharmacists, publishedInventoryCount, publishedWithDisclosureCount] = await Promise.all([
    DrugLicence.find({ pharmacy: pharmacyId, isPublished: true }).lean(),
    Pharmacist.find({ pharmacy: pharmacyId, isPublished: true }).lean(),
    InventoryItem.countDocuments({ pharmacy: pharmacyId, isPublished: true }),
    InventoryItem.countDocuments({
      pharmacy: pharmacyId,
      isPublished: true,
      genericName: trusted({ $nin: ['', null] }),
      'hospitalDisclosure.ptr': trusted({ $ne: null }),
      'hospitalDisclosure.ptc': trusted({ $ne: null }),
    }),
  ]);
  return {
    pharmacy,
    publishedLicences,
    publishedPharmacists,
    publishedInventoryCount,
    publishedWithDisclosureCount,
    now: new Date(),
  };
}

export function nextStockReviewDate(pharmacy: PharmacyDoc): Date | null {
  if (!pharmacy.inventoryLastUpdatedAt) return null;
  const days = pharmacy.inventoryReviewIntervalDays ?? 7;
  return new Date(pharmacy.inventoryLastUpdatedAt.getTime() + days * 86_400_000);
}

/** Pure evaluation of an automatic check — unit-tested directly. */
export function runAutoCheck(check: AutoCheck, ctx: ComplianceContext): CheckResult {
  const p = ctx.pharmacy;
  const missing: string[] = [];
  const need = (cond: unknown, label: string) => {
    if (!cond) missing.push(label);
  };

  switch (check) {
    case 'pharmacy_identity':
      need(p.name, 'Pharmacy name');
      need(p.category, 'Pharmacy category');
      need(p.contact?.phone, 'Phone number');
      break;
    case 'drug_licence':
      need(ctx.publishedLicences.some((l) => l.licenceNumber && l.licenceType), 'A verified and published drug licence');
      if (ctx.publishedLicences.length && ctx.publishedLicences.every((l) => l.expiryDate && l.expiryDate < ctx.now)) {
        missing.push('Every published licence has passed its expiry date');
      }
      break;
    case 'licence_holder':
      need(p.licenceHolderName, 'Licence-holder name on the pharmacy profile');
      need(ctx.publishedLicences.some((l) => l.licenceHolderName), 'Licence-holder name on a published licence');
      break;
    case 'premises_address':
      need(p.address?.line1, 'Street address');
      need(p.address?.city, 'City');
      need(p.address?.pincode, 'PIN code');
      need(ctx.publishedLicences.some((l) => l.premisesAddress), 'Premises address on a published licence');
      break;
    case 'pharmacist_info':
      need(ctx.publishedPharmacists.length > 0, 'A published pharmacist (requires consent and verification)');
      break;
    case 'pharmacist_photo':
      need(ctx.publishedPharmacists.length > 0, 'A published pharmacist');
      if (ctx.publishedPharmacists.length) need(ctx.publishedPharmacists.every((ph) => ph.photo), 'Photograph for each published pharmacist');
      break;
    case 'pharmacist_registration': {
      const ok = ctx.publishedPharmacists.some(
        (ph) =>
          ph.registrationNumber &&
          ph.stateCouncil &&
          ph.registrationStatus === 'active' &&
          (!ph.registrationValidUntil || ph.registrationValidUntil >= ctx.now),
      );
      need(ok, 'A published pharmacist with an active, unexpired registration');
      break;
    }
    case 'weekly_stock_update': {
      need(ctx.publishedInventoryCount > 0, 'At least one published medicine');
      const next = nextStockReviewDate(p);
      need(next && next >= ctx.now, `Stock update within the last ${p.inventoryReviewIntervalDays ?? 7} days`);
      break;
    }
    case 'public_website':
      need(p.website?.publicUrl, 'Public website URL in Settings');
      break;
    case 'qr_ready':
      need(p.website?.publicUrl, 'Public website URL in Settings');
      need(p.qr?.lastGeneratedAt && p.qr?.generatedForUrl === p.website?.publicUrl, 'QR code generated for the current URL');
      break;
    case 'hospital_disclosures':
      need(p.disclosure?.hospitalModeEnabled, 'Hospital disclosure mode enabled in Settings');
      need(ctx.publishedInventoryCount > 0, 'Published medicines');
      if (ctx.publishedInventoryCount > 0) {
        need(
          ctx.publishedWithDisclosureCount === ctx.publishedInventoryCount,
          `Generic name, PTR and PTC for all published medicines (${ctx.publishedWithDisclosureCount}/${ctx.publishedInventoryCount} complete)`,
        );
      }
      break;
    default:
      missing.push('Unknown check');
  }
  return { complete: missing.length === 0, missing };
}

export function appliesToPharmacy(appliesTo: string, category: string): boolean {
  return appliesTo === 'all' || appliesTo === category;
}

export function evaluateItem(item: ComplianceItemDoc | Record<string, unknown>, ctx: ComplianceContext) {
  const i = item as ComplianceItemDoc;
  let status: ComplianceStatus;
  let missing: string[] = [];

  const reviewDue =
    i.reviewIntervalDays > 0 &&
    !i.autoCheck &&
    (!i.lastReviewedAt || i.lastReviewedAt.getTime() + i.reviewIntervalDays * 86_400_000 < ctx.now.getTime());

  if (!i.enabled) status = 'disabled';
  else if (!appliesToPharmacy(i.appliesTo, ctx.pharmacy.category)) status = 'not_applicable';
  else if (i.manualStatus === 'not_applicable') status = 'not_applicable';
  else if (i.autoCheck) {
    const result = runAutoCheck(i.autoCheck as AutoCheck, ctx);
    missing = result.missing;
    status = result.complete ? 'complete' : 'incomplete';
  } else if (i.manualStatus === 'complete') {
    status = reviewDue ? 'review_due' : 'complete';
  } else {
    status = i.manualStatus === 'action_required' ? 'incomplete' : 'needs_review';
  }

  const nextReviewAt =
    i.reviewIntervalDays > 0 && i.lastReviewedAt ? new Date(i.lastReviewedAt.getTime() + i.reviewIntervalDays * 86_400_000) : null;

  return {
    id: String(i._id),
    key: i.key,
    title: i.title,
    description: i.description,
    group: i.group,
    requirementLevel: i.requirementLevel,
    proposedLevel: i.proposedLevel ?? null,
    sourceVerification: i.sourceVerification,
    legalReference: i.legalReference,
    appliesTo: i.appliesTo,
    automatic: Boolean(i.autoCheck),
    actionPath: i.actionPath,
    enabled: i.enabled,
    manualStatus: i.manualStatus,
    adminNote: i.adminNote,
    reviewIntervalDays: i.reviewIntervalDays,
    lastReviewedAt: i.lastReviewedAt,
    nextReviewAt,
    status,
    missing,
  };
}

export type EvaluatedComplianceItem = ReturnType<typeof evaluateItem>;

/** Ensures every default definition exists for the pharmacy without overwriting owner edits. */
export async function ensureComplianceItems(pharmacyId: Types.ObjectId | string): Promise<void> {
  const existing = await ComplianceItem.find({ pharmacy: pharmacyId }).select('key').lean();
  const have = new Set(existing.map((e) => e.key));
  const missing = COMPLIANCE_DEFINITIONS.map((d, index) => ({ ...d, sortOrder: index, pharmacy: pharmacyId })).filter((d) => !have.has(d.key));
  if (missing.length) await ComplianceItem.insertMany(missing, { ordered: false });
}

export async function getComplianceReport(pharmacy: PharmacyDoc) {
  await ensureComplianceItems(pharmacy._id);
  const [items, ctx] = await Promise.all([
    ComplianceItem.find({ pharmacy: pharmacy._id }).sort({ sortOrder: 1 }),
    loadComplianceContext(pharmacy),
  ]);
  const evaluated = items.map((item) => evaluateItem(item, ctx));
  const active = evaluated.filter((e) => e.status !== 'not_applicable' && e.status !== 'disabled');
  return {
    items: evaluated,
    summary: {
      total: active.length,
      complete: active.filter((e) => e.status === 'complete').length,
      incomplete: active.filter((e) => e.status === 'incomplete').length,
      needsReview: active.filter((e) => e.status === 'needs_review' || e.status === 'review_due').length,
      pendingLegalVerification: active.filter((e) => e.requirementLevel === 'pending_verification').length,
    },
    inventory: {
      lastUpdatedAt: pharmacy.inventoryLastUpdatedAt ?? null,
      reviewIntervalDays: pharmacy.inventoryReviewIntervalDays,
      nextReviewAt: nextStockReviewDate(pharmacy),
    },
  };
}
