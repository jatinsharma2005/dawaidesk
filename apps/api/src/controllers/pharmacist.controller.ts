import type { Request, Response } from 'express';
import { trusted } from 'mongoose';
import { hasPermission } from '../config/permissions';
import { Pharmacist, type PharmacistDoc } from '../models';
import { diffFields, recordAudit } from '../services/audit.service';
import { assertAssetRef, serializeAsset } from '../services/media.service';
import { publicPharmacist } from '../services/serializers';
import { getPublicPharmacy } from '../services/tenant.service';
import { ApiError } from '../utils/ApiError';
import { sendSuccess } from '../utils/response';

function serializeAdminPharmacist(p: PharmacistDoc) {
  return {
    id: String(p._id),
    fullName: p.fullName,
    photo: serializeAsset(p.photo as unknown as Record<string, unknown> & { _id: unknown }),
    qualification: p.qualification,
    registrationNumber: p.registrationNumber,
    stateCouncil: p.stateCouncil,
    registrationStatus: p.registrationStatus,
    registrationValidUntil: p.registrationValidUntil ?? null,
    effectiveFrom: p.effectiveFrom ?? null,
    effectiveTo: p.effectiveTo ?? null,
    professionalSummary: p.professionalSummary ?? '',
    document: serializeAsset(p.document as unknown as Record<string, unknown> & { _id: unknown }),
    verificationStatus: p.verificationStatus,
    verification: p.verification,
    consent: p.consent,
    isPrimary: p.isPrimary,
    isPublished: p.isPublished,
    internalNotes: p.internalNotes ?? '',
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

export async function listPublicPharmacists(_req: Request, res: Response) {
  const pharmacy = await getPublicPharmacy();
  const list = await Pharmacist.find({ pharmacy: pharmacy._id, isPublished: true })
    .sort({ isPrimary: -1, createdAt: 1 })
    .lean();
  return sendSuccess(res, list.map(publicPharmacist));
}

export async function listAdminPharmacists(req: Request, res: Response) {
  const list = await Pharmacist.find({ pharmacy: req.user!.pharmacyId })
    .populate(['photo', 'document'])
    .sort({ isPrimary: -1, createdAt: -1 });
  return sendSuccess(res, list.map(serializeAdminPharmacist));
}

export async function createPharmacist(req: Request, res: Response) {
  const pid = req.user!.pharmacyId;
  const body = req.body as Record<string, unknown>;
  await assertAssetRef(body.photo as string | null | undefined, pid, ['pharmacist_photo'], 'photo');
  await assertAssetRef(body.document as string | null | undefined, pid, ['pharmacist_document'], 'document');

  if (body.isPrimary) {
    await Pharmacist.updateMany({ pharmacy: pid, isPrimary: true }, { $set: { isPrimary: false } });
  }

  const created = await Pharmacist.create({
    ...body,
    pharmacy: pid,
    verificationStatus: body.document ? 'document_uploaded' : 'not_submitted',
    isPublished: false,
    createdBy: req.user!.id,
    updatedBy: req.user!.id,
  });
  await created.populate(['photo', 'document']);

  await recordAudit(req, {
    action: 'pharmacist.created',
    entity: 'pharmacist',
    entityId: String(created._id),
    summary: `Added pharmacist ${created.fullName} (${created.registrationNumber})`,
  });

  return sendSuccess(res, serializeAdminPharmacist(created), 201);
}

export async function updatePharmacist(req: Request, res: Response) {
  const pid = req.user!.pharmacyId;
  const pharmacist = await Pharmacist.findOne({ _id: req.params.id, pharmacy: pid });
  if (!pharmacist) throw ApiError.notFound('Pharmacist record not found.');

  const body = req.body as Record<string, unknown>;
  if (body.photo !== undefined) await assertAssetRef(body.photo as string | null, pid, ['pharmacist_photo'], 'photo');
  if (body.document !== undefined) await assertAssetRef(body.document as string | null, pid, ['pharmacist_document'], 'document');

  const before = pharmacist.toObject() as unknown as Record<string, unknown>;
  const changes = diffFields(before, body);

  if (body.isPrimary === true) {
    await Pharmacist.updateMany(
      { pharmacy: pid, _id: trusted({ $ne: pharmacist._id }), isPrimary: true },
      { $set: { isPrimary: false } },
    );
  }

  for (const [k, v] of Object.entries(body)) {
    if (v !== undefined) pharmacist.set(k, v);
  }

  const credentialChanged = ['fullName', 'qualification', 'registrationNumber', 'stateCouncil', 'document'].some((f) =>
    changes.includes(f),
  );
  if (credentialChanged) {
    if (pharmacist.verificationStatus === 'verified' || pharmacist.verificationStatus === 'rejected') {
      pharmacist.verificationStatus = pharmacist.document ? 'document_uploaded' : 'not_submitted';
      pharmacist.isPublished = false;
    } else if (!pharmacist.document) {
      pharmacist.verificationStatus = 'not_submitted';
    } else if (pharmacist.verificationStatus === 'not_submitted') {
      pharmacist.verificationStatus = 'document_uploaded';
    }
  }

  pharmacist.set('updatedBy', req.user!.id);
  await pharmacist.save();
  await pharmacist.populate(['photo', 'document']);

  if (changes.length) {
    await recordAudit(req, {
      action: 'pharmacist.updated',
      entity: 'pharmacist',
      entityId: String(pharmacist._id),
      summary: `Updated pharmacist ${pharmacist.fullName} (${changes.join(', ')})`,
      changes,
    });
  }

  return sendSuccess(res, serializeAdminPharmacist(pharmacist));
}

export async function deletePharmacist(req: Request, res: Response) {
  const pharmacist = await Pharmacist.findOneAndDelete({ _id: req.params.id, pharmacy: req.user!.pharmacyId });
  if (!pharmacist) throw ApiError.notFound('Pharmacist record not found.');

  await recordAudit(req, {
    action: 'pharmacist.deleted',
    entity: 'pharmacist',
    entityId: String(pharmacist._id),
    summary: `Removed pharmacist record for ${pharmacist.fullName}`,
  });

  return sendSuccess(res, { deleted: true, id: String(pharmacist._id) });
}

export async function recordConsent(req: Request, res: Response) {
  const pharmacist = await Pharmacist.findOne({ _id: req.params.id, pharmacy: req.user!.pharmacyId });
  if (!pharmacist) throw ApiError.notFound('Pharmacist record not found.');

  const { publicDisplay, method } = req.body as { publicDisplay: boolean; method?: string };
  pharmacist.set('consent', {
    publicDisplay,
    recordedAt: publicDisplay ? new Date() : null,
    recordedBy: req.user!.id,
    method: method ?? '',
  });
  if (!publicDisplay) {
    pharmacist.isPublished = false;
  }
  pharmacist.set('updatedBy', req.user!.id);
  await pharmacist.save();
  await pharmacist.populate(['photo', 'document']);

  await recordAudit(req, {
    action: publicDisplay ? 'pharmacist.consent_recorded' : 'pharmacist.consent_withdrawn',
    entity: 'pharmacist',
    entityId: String(pharmacist._id),
    summary: `${publicDisplay ? 'Recorded' : 'Withdrew'} public display consent for ${pharmacist.fullName}`,
  });

  return sendSuccess(res, serializeAdminPharmacist(pharmacist));
}

export async function transitionVerification(req: Request, res: Response) {
  const pharmacist = await Pharmacist.findOne({ _id: req.params.id, pharmacy: req.user!.pharmacyId });
  if (!pharmacist) throw ApiError.notFound('Pharmacist record not found.');

  const { action, note } = req.body as { action: 'submit' | 'verify' | 'reject' | 'reset'; note?: string };
  if ((action === 'verify' || action === 'reject') && !hasPermission(req.user!.role, 'verification:manage')) {
    throw ApiError.forbidden('Only the pharmacy owner can verify or reject pharmacist credentials.');
  }

  if (action === 'submit') {
    if (!pharmacist.document) {
      throw ApiError.precondition('Upload the registration certificate before submitting for verification.');
    }
    pharmacist.verificationStatus = 'pending_verification';
  } else if (action === 'verify') {
    if (!pharmacist.document) {
      throw ApiError.precondition('A registration certificate must be attached before marking as verified.');
    }
    pharmacist.verificationStatus = 'verified';
    pharmacist.set('verification', { reviewedBy: req.user!.id, reviewedAt: new Date(), note: note ?? '' });
  } else if (action === 'reject') {
    pharmacist.verificationStatus = 'rejected';
    pharmacist.isPublished = false;
    pharmacist.set('verification', { reviewedBy: req.user!.id, reviewedAt: new Date(), note: note ?? '' });
  } else if (action === 'reset') {
    pharmacist.verificationStatus = pharmacist.document ? 'document_uploaded' : 'not_submitted';
    pharmacist.isPublished = false;
  }

  pharmacist.set('updatedBy', req.user!.id);
  await pharmacist.save();
  await pharmacist.populate(['photo', 'document']);

  await recordAudit(req, {
    action: `pharmacist.${action}`,
    entity: 'pharmacist',
    entityId: String(pharmacist._id),
    summary: `Pharmacist ${pharmacist.fullName}: verification status set to ${pharmacist.verificationStatus}`,
  });

  return sendSuccess(res, serializeAdminPharmacist(pharmacist));
}

export async function togglePublish(req: Request, res: Response) {
  const pharmacist = await Pharmacist.findOne({ _id: req.params.id, pharmacy: req.user!.pharmacyId });
  if (!pharmacist) throw ApiError.notFound('Pharmacist record not found.');

  const { isPublished } = req.body as { isPublished: boolean };
  if (isPublished) {
    const missing: string[] = [];
    if (pharmacist.verificationStatus !== 'verified') missing.push('registration must be verified against the original certificate');
    if (!pharmacist.consent?.publicDisplay) missing.push('pharmacist consent for public display must be recorded');
    if (missing.length) {
      throw ApiError.precondition(`Cannot publish yet: ${missing.join('; ')}.`);
    }
  }

  pharmacist.isPublished = isPublished;
  pharmacist.set('updatedBy', req.user!.id);
  await pharmacist.save();
  await pharmacist.populate(['photo', 'document']);

  await recordAudit(req, {
    action: isPublished ? 'pharmacist.published' : 'pharmacist.unpublished',
    entity: 'pharmacist',
    entityId: String(pharmacist._id),
    summary: `${isPublished ? 'Published' : 'Unpublished'} pharmacist ${pharmacist.fullName}`,
  });

  return sendSuccess(res, serializeAdminPharmacist(pharmacist));
}
