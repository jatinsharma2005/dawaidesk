import type { Request, Response } from 'express';
import { MEDIA_PURPOSES, MediaAsset, type MediaPurpose } from '../models';
import { ALLOWED_TYPES_BY_PURPOSE, assertAllowedFile } from '../middleware/upload';
import { recordAudit } from '../services/audit.service';
import { sendMedia, serializeAsset, storeMedia } from '../services/media.service';
import { ApiError } from '../utils/ApiError';
import { sendSuccess } from '../utils/response';

export async function uploadMedia(req: Request, res: Response) {
  const purpose = String(req.body?.purpose ?? '') as MediaPurpose;
  if (!MEDIA_PURPOSES.includes(purpose)) {
    throw ApiError.validation('Choose a valid upload purpose.', [{ field: 'purpose', message: 'Invalid upload purpose' }]);
  }

  const allowed = ALLOWED_TYPES_BY_PURPOSE[purpose];
  const detectedMime = assertAllowedFile(req.file, allowed);

  const asset = await storeMedia({
    buffer: req.file!.buffer,
    mimeType: detectedMime,
    originalName: req.file!.originalname,
    purpose,
    pharmacyId: req.user!.pharmacyId,
    userId: req.user!.id,
  });

  await recordAudit(req, {
    action: 'media.uploaded',
    entity: 'media',
    entityId: String(asset._id),
    summary: `Uploaded ${purpose.replace(/_/g, ' ')} (${asset.originalName})`,
  });

  return sendSuccess(res, serializeAsset(asset), 201);
}

/** Public route: ONLY serves assets whose visibility is strictly 'public'. */
export async function servePublicMedia(req: Request, res: Response) {
  const asset = await MediaAsset.findOne({ _id: req.params.id, visibility: 'public' });
  if (!asset) throw ApiError.notFound('File not found.');
  await sendMedia(res, asset, false);
}

/** Authenticated admin route: serves private documents scoped to the user's pharmacy. */
export async function serveAdminMedia(req: Request, res: Response) {
  const asset = await MediaAsset.findOne({ _id: req.params.id, pharmacy: req.user!.pharmacyId });
  if (!asset) throw ApiError.notFound('Document not found.');
  const download = req.query.download === '1' || req.query.download === 'true';
  await sendMedia(res, asset, download);
}
