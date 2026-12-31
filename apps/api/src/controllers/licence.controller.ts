import type { Request, Response } from 'express';
import { hasPermission } from '../config/permissions';
import { DrugLicence, type DrugLicenceDoc } from '../models';
import { diffFields, recordAudit } from '../services/audit.service';
import { assertAssetRef, serializeAsset } from '../services/media.service';
import { publicLicence } from '../services/serializers';
import { getPublicPharmacy } from '../services/tenant.service';
import { ApiError } from '../utils/ApiError';
import { sendSuccess } from '../utils/response';

function serializeAdminLicence(l: DrugLicenceDoc) {
  return {
    id: String(l._id),
    licenceType: l.licenceType,
    licenceNumber: l.licenceNumber,
    licenceHolderName: l.licenceHolderName,
    premisesAddress: l.premisesAddress,
    issueDate: l.issueDate ?? null,
    expiryDate: l.expiryDate ?? null,
    licensingAuthority: l.licensingAuthority ?? '',
    document: serializeAsset(l.document as unknown as Record<string, unknown> & { _id: unknown }),
    verificationStatus: l.verificationStatus,
    verification: l.verification,
    internalNotes: l.internalNotes ?? '',
    isPublished: l.isPublished,
    createdAt: l.createdAt,
    updatedAt: l.updatedAt,
  };
}

/** Public list of published licences (sensitive fields & documents excluded). */
export async function listPublicLicences(_req: Request, res: Response) {
  const pharmacy = await getPublicPharmacy();
  const licences = await DrugLicence.find({ pharmacy: pharmacy._id, isPublished: true }).sort({ createdAt: 1 }).lean();
  return sendSuccess(res, licences.map(publicLicence));
}

export async function listAdminLicences(req: Request, res: Response) {
  const licences = await DrugLicence.find({ pharmacy: req.user!.pharmacyId })
    .populate('document')
    .sort({ createdAt: -1 });
  return sendSuccess(res, licences.map(serializeAdminLicence));
}

export async function createLicence(req: Request, res: Response) {
  const pid = req.user!.pharmacyId;
  const body = req.body as Record<string, unknown>;
  await assertAssetRef(body.document as string | null | undefined, pid, ['licence_document'], 'document');

  const created = await DrugLicence.create({
    ...body,
    pharmacy: pid,
    // Uploading a document NEVER auto-verifies a licence.
    verificationStatus: body.document ? 'document_uploaded' : 'not_submitted',
    isPublished: false,
    createdBy: req.user!.id,
    updatedBy: req.user!.id,
  });
  await created.populate('document');

  await recordAudit(req, {
    action: 'licence.created',
    entity: 'licence',
    entityId: String(created._id),
    summary: `Added ${created.licenceType} (${created.licenceNumber})`,
  });

  return sendSuccess(res, serializeAdminLicence(created), 201);
}

export async function updateLicence(req: Request, res: Response) {
  const pid = req.user!.pharmacyId;
  const licence = await DrugLicence.findOne({ _id: req.params.id, pharmacy: pid });
  if (!licence) throw ApiError.notFound('Drug licence record not found.');

  const body = req.body as Record<string, unknown>;
  if (body.document !== undefined) {
    await assertAssetRef(body.document as string | null, pid, ['licence_document'], 'document');
  }

  const before = licence.toObject() as unknown as Record<string, unknown>;
  const changes = diffFields(before, body);

  const keyFieldsChanged = ['licenceType', 'licenceNumber', 'licenceHolderName', 'premisesAddress', 'issueDate', 'expiryDate', 'document'].some(
    (f) => changes.includes(f),
  );

  for (const [k, v] of Object.entries(body)) {
    if (v !== undefined) licence.set(k, v);
  }

  // If core licence details or document changed after verification, reset verification status.
  if (keyFieldsChanged) {
    if (licence.verificationStatus === 'verified' || licence.verificationStatus === 'rejected') {
      licence.verificationStatus = licence.document ? 'document_uploaded' : 'not_submitted';
      licence.isPublished = false;
    } else if (!licence.document) {
      licence.verificationStatus = 'not_submitted';
    } else if (licence.verificationStatus === 'not_submitted') {
      licence.verificationStatus = 'document_uploaded';
    }
  }

  licence.set('updatedBy', req.user!.id);
  await licence.save();
  await licence.populate('document');

  if (changes.length) {
    await recordAudit(req, {
      action: 'licence.updated',
      entity: 'licence',
      entityId: String(licence._id),
      summary: `Updated licence ${licence.licenceNumber} (${changes.join(', ')})`,
      changes,
    });
  }

  return sendSuccess(res, serializeAdminLicence(licence));
}

export async function deleteLicence(req: Request, res: Response) {
  const licence = await DrugLicence.findOneAndDelete({ _id: req.params.id, pharmacy: req.user!.pharmacyId });
  if (!licence) throw ApiError.notFound('Drug licence record not found.');

  await recordAudit(req, {
    action: 'licence.deleted',
    entity: 'licence',
    entityId: String(licence._id),
    summary: `Deleted licence ${licence.licenceNumber}`,
  });

  return sendSuccess(res, { deleted: true, id: String(licence._id) });
}

export async function transitionVerification(req: Request, res: Response) {
  const licence = await DrugLicence.findOne({ _id: req.params.id, pharmacy: req.user!.pharmacyId });
  if (!licence) throw ApiError.notFound('Drug licence record not found.');

  const { action, note } = req.body as { action: 'submit' | 'verify' | 'reject' | 'reset'; note?: string };

  if ((action === 'verify' || action === 'reject') && !hasPermission(req.user!.role, 'verification:manage')) {
    throw ApiError.forbidden('Only the pharmacy owner can verify or reject a licence record.');
  }

  if (action === 'submit') {
    if (!licence.document) {
      throw ApiError.precondition('Upload the supporting licence document before submitting for verification.');
    }
    licence.verificationStatus = 'pending_verification';
  } else if (action === 'verify') {
    if (!licence.document) {
      throw ApiError.precondition('A supporting licence document must be attached before marking as verified.');
    }
    licence.verificationStatus = 'verified';
    licence.set('verification', { reviewedBy: req.user!.id, reviewedAt: new Date(), note: note ?? '' });
  } else if (action === 'reject') {
    licence.verificationStatus = 'rejected';
    licence.isPublished = false;
    licence.set('verification', { reviewedBy: req.user!.id, reviewedAt: new Date(), note: note ?? '' });
  } else if (action === 'reset') {
    licence.verificationStatus = licence.document ? 'document_uploaded' : 'not_submitted';
    licence.isPublished = false;
  }

  licence.set('updatedBy', req.user!.id);
  await licence.save();
  await licence.populate('document');

  await recordAudit(req, {
    action: `licence.${action}`,
    entity: 'licence',
    entityId: String(licence._id),
    summary: `Licence ${licence.licenceNumber}: verification status set to ${licence.verificationStatus}`,
  });

  return sendSuccess(res, serializeAdminLicence(licence));
}

export async function togglePublish(req: Request, res: Response) {
  const licence = await DrugLicence.findOne({ _id: req.params.id, pharmacy: req.user!.pharmacyId });
  if (!licence) throw ApiError.notFound('Drug licence record not found.');

  const { isPublished } = req.body as { isPublished: boolean };
  if (isPublished && licence.verificationStatus !== 'verified') {
    throw ApiError.precondition('Verify the licence details against the original document before publishing.');
  }

  licence.isPublished = isPublished;
  licence.set('updatedBy', req.user!.id);
  await licence.save();
  await licence.populate('document');

  await recordAudit(req, {
    action: isPublished ? 'licence.published' : 'licence.unpublished',
    entity: 'licence',
    entityId: String(licence._id),
    summary: `${isPublished ? 'Published' : 'Unpublished'} licence ${licence.licenceNumber}`,
  });

  return sendSuccess(res, serializeAdminLicence(licence));
}
