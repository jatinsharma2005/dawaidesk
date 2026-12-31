import { createHash } from 'node:crypto';
import type { Response } from 'express';
import type { Types } from 'mongoose';
import { MediaAsset, PUBLIC_PURPOSES, type MediaAssetDoc, type MediaPurpose } from '../models';
import { ApiError } from '../utils/ApiError';
import { safeFileName } from '../middleware/upload';
import { getStorage } from './storage';

const EXTENSIONS: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

export async function storeMedia(params: {
  buffer: Buffer;
  mimeType: string;
  originalName: string;
  purpose: MediaPurpose;
  pharmacyId: string | Types.ObjectId;
  userId?: string | null;
}): Promise<MediaAssetDoc> {
  const visibility = PUBLIC_PURPOSES.includes(params.purpose) ? 'public' : 'private';
  const storage = getStorage();
  const { key } = await storage.put(params.buffer, {
    visibility,
    mimeType: params.mimeType,
    extension: EXTENSIONS[params.mimeType] ?? 'bin',
  });
  return MediaAsset.create({
    pharmacy: params.pharmacyId,
    purpose: params.purpose,
    visibility,
    storageProvider: storage.name,
    storageKey: key,
    originalName: safeFileName(params.originalName),
    mimeType: params.mimeType,
    size: params.buffer.length,
    checksum: createHash('sha256').update(params.buffer).digest('hex'),
    uploadedBy: params.userId ?? null,
  });
}

export function mediaUrl(asset: { _id: unknown; visibility: string }): string {
  return asset.visibility === 'public' ? `/api/media/${String(asset._id)}` : `/api/admin/media/${String(asset._id)}`;
}

export interface SerializedAsset {
  id: string;
  url: string;
  originalName: string;
  mimeType: string;
  size: number;
  purpose: string;
  visibility: string;
  createdAt: Date;
}

export function serializeAsset(asset: MediaAssetDoc | (Record<string, unknown> & { _id: unknown }) | null | undefined): SerializedAsset | null {
  if (!asset || typeof asset !== 'object' || !('storageKey' in asset)) return null;
  const a = asset as unknown as MediaAssetDoc;
  return {
    id: String(a._id),
    url: mediaUrl(a),
    originalName: a.originalName,
    mimeType: a.mimeType,
    size: a.size,
    purpose: a.purpose,
    visibility: a.visibility,
    createdAt: a.createdAt as unknown as Date,
  };
}

/** Referential integrity: a referenced asset must exist, belong to the pharmacy and have the right purpose. */
export async function assertAssetRef(
  id: string | null | undefined,
  pharmacyId: string,
  purposes: MediaPurpose[],
  field: string,
): Promise<void> {
  if (!id) return;
  const asset = await MediaAsset.findOne({ _id: id, pharmacy: pharmacyId }).lean();
  if (!asset || !purposes.includes(asset.purpose as MediaPurpose)) {
    throw ApiError.validation('The attached file is not valid for this field.', [{ field, message: 'Upload the file again.' }]);
  }
}

export async function sendMedia(res: Response, asset: MediaAssetDoc, download: boolean): Promise<void> {
  const storage = getStorage();
  const resolved = await storage.resolve(asset.storageKey, { visibility: asset.visibility as 'public' | 'private', mimeType: asset.mimeType });
  res.setHeader('Cache-Control', asset.visibility === 'public' ? 'public, max-age=300' : 'private, no-store');
  if (resolved.kind === 'redirect') {
    res.redirect(302, resolved.url);
    return;
  }
  res.setHeader('Content-Type', asset.mimeType);
  if (resolved.size) res.setHeader('Content-Length', String(resolved.size));
  res.setHeader(
    'Content-Disposition',
    `${download ? 'attachment' : 'inline'}; filename="${asset.originalName.replace(/"/g, '')}"`,
  );
  resolved.stream.on('error', () => res.destroy());
  resolved.stream.pipe(res);
}
