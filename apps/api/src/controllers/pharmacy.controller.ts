import type { Request, Response } from 'express';
import { DrugLicence, InventoryItem, Pharmacist } from '../models';
import { diffFields, recordAudit } from '../services/audit.service';
import { assertAssetRef, serializeAsset } from '../services/media.service';
import { buildOverview } from '../services/overview.service';
import { publicInventoryItem, publicLicence, publicPharmacist, publicPharmacy } from '../services/serializers';
import { getPublicPharmacy, getUserPharmacy } from '../services/tenant.service';
import { sendSuccess } from '../utils/response';

/** Public pharmacy profile + published licences, pharmacists and inventory preview. */
export async function getPublicProfile(_req: Request, res: Response) {
  const pharmacy = await getPublicPharmacy();
  const pid = pharmacy._id;
  const serializedPharmacy = publicPharmacy(pharmacy);

  const [licences, pharmacists, previewItems, publishedInventoryCount] = await Promise.all([
    DrugLicence.find({ pharmacy: pid, isPublished: true }).sort({ createdAt: 1 }).lean(),
    Pharmacist.find({ pharmacy: pid, isPublished: true }).sort({ isPrimary: -1, createdAt: 1 }).lean(),
    InventoryItem.find({ pharmacy: pid, isPublished: true }).sort({ updatedAt: -1 }).limit(8).lean(),
    InventoryItem.countDocuments({ pharmacy: pid, isPublished: true }),
  ]);

  return sendSuccess(res, {
    pharmacy: serializedPharmacy,
    licences: licences.map(publicLicence),
    pharmacists: pharmacists.map(publicPharmacist),
    inventoryPreview: previewItems.map((i) => publicInventoryItem(i, serializedPharmacy.disclosure)),
    inventoryCount: publishedInventoryCount,
  });
}

/** Full admin representation of the pharmacy (including private documents and settings). */
export async function getAdminProfile(req: Request, res: Response) {
  const pharmacy = await getUserPharmacy(req);
  await pharmacy.populate(['logo', 'documents.asset']);
  return sendSuccess(res, serializeAdminPharmacy(pharmacy));
}

function serializeAdminPharmacy(p: Awaited<ReturnType<typeof getUserPharmacy>>) {
  return {
    id: String(p._id),
    name: p.name,
    slug: p.slug,
    category: p.category,
    categoryLabel: p.categoryLabel,
    tagline: p.tagline,
    about: p.about,
    establishedYear: p.establishedYear ?? null,
    licenceHolderName: p.licenceHolderName,
    address: p.address,
    contact: p.contact,
    operatingHours: p.operatingHours,
    hoursNote: p.hoursNote,
    logo: serializeAsset(p.logo as unknown as Record<string, unknown> & { _id: unknown }),
    documents: (p.documents ?? []).map((d) => ({
      id: String(d._id),
      label: d.label,
      asset: serializeAsset(d.asset as unknown as Record<string, unknown> & { _id: unknown }),
      createdAt: d.createdAt,
    })),
    website: p.website,
    map: p.map,
    disclosure: p.disclosure,
    inventoryReviewIntervalDays: p.inventoryReviewIntervalDays,
    inventoryLastUpdatedAt: p.inventoryLastUpdatedAt ?? null,
    qr: p.qr,
    isDemo: p.isDemo,
    updatedAt: p.updatedAt,
  };
}

export async function updateProfile(req: Request, res: Response) {
  const pharmacy = await getUserPharmacy(req);
  const body = req.body as Record<string, unknown>;
  const pid = String(pharmacy._id);

  if (body.logo !== undefined) {
    await assertAssetRef(body.logo as string | null, pid, ['logo'], 'logo');
  }
  if (Array.isArray(body.documents)) {
    for (let i = 0; i < body.documents.length; i++) {
      const doc = body.documents[i] as { asset: string };
      await assertAssetRef(doc.asset, pid, ['pharmacy_document'], `documents.${i}.asset`);
    }
  }

  const before = pharmacy.toObject() as unknown as Record<string, unknown>;
  const changes = diffFields(before, body);

  const scalarFields = [
    'name',
    'category',
    'categoryLabel',
    'tagline',
    'about',
    'establishedYear',
    'licenceHolderName',
    'operatingHours',
    'hoursNote',
    'logo',
    'documents',
  ] as const;

  for (const field of scalarFields) {
    if (body[field] !== undefined) {
      pharmacy.set(field, body[field]);
    }
  }
  if (body.address && typeof body.address === 'object') {
    pharmacy.set('address', { ...(pharmacy.toObject().address ?? {}), ...(body.address as Record<string, unknown>) });
  }
  if (body.contact && typeof body.contact === 'object') {
    pharmacy.set('contact', { ...(pharmacy.toObject().contact ?? {}), ...(body.contact as Record<string, unknown>) });
  }

  // Turning off hospital category disables hospital disclosure mode automatically so retail stores don't show hospital fields.
  if (body.category && body.category !== 'hospital' && pharmacy.disclosure?.hospitalModeEnabled) {
    pharmacy.set('disclosure.hospitalModeEnabled', false);
  }

  await pharmacy.save();
  await pharmacy.populate(['logo', 'documents.asset']);

  if (changes.length) {
    await recordAudit(req, {
      action: 'pharmacy.updated',
      entity: 'pharmacy',
      entityId: String(pharmacy._id),
      summary: `Updated pharmacy profile (${changes.join(', ')})`,
      changes,
    });
  }

  return sendSuccess(res, serializeAdminPharmacy(pharmacy));
}

export async function updateSettings(req: Request, res: Response) {
  const pharmacy = await getUserPharmacy(req);
  const body = req.body as {
    website?: { publicUrl?: string };
    map?: { embedUrl?: string; directionsUrl?: string };
    disclosure?: {
      hospitalModeEnabled?: boolean;
      showGenericName?: boolean;
      showPtr?: boolean;
      showPtc?: boolean;
      publicNote?: string;
    };
    inventoryReviewIntervalDays?: number;
  };

  const currentObj = pharmacy.toObject();
  const changed: string[] = [];
  if (body.website) {
    pharmacy.set('website', { ...(currentObj.website ?? {}), ...body.website });
    changed.push('website');
  }
  if (body.map) {
    pharmacy.set('map', { ...(currentObj.map ?? {}), ...body.map });
    changed.push('map');
  }
  if (body.disclosure) {
    const nextDisclosure = { ...(currentObj.disclosure ?? {}), ...body.disclosure };
    if (pharmacy.category !== 'hospital') {
      nextDisclosure.hospitalModeEnabled = false;
    }
    pharmacy.set('disclosure', nextDisclosure);
    changed.push('disclosure');
  }
  if (body.inventoryReviewIntervalDays !== undefined) {
    pharmacy.inventoryReviewIntervalDays = body.inventoryReviewIntervalDays;
    changed.push('inventoryReviewIntervalDays');
  }

  await pharmacy.save();
  await pharmacy.populate(['logo', 'documents.asset']);

  if (changed.length) {
    await recordAudit(req, {
      action: 'settings.updated',
      entity: 'pharmacy',
      entityId: String(pharmacy._id),
      summary: `Updated settings (${changed.join(', ')})`,
      changes: changed,
    });
  }

  return sendSuccess(res, serializeAdminPharmacy(pharmacy));
}

export async function getOverview(req: Request, res: Response) {
  const pharmacy = await getUserPharmacy(req);
  const data = await buildOverview(pharmacy);
  return sendSuccess(res, data);
}
