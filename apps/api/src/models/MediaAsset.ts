import { Schema, model, type HydratedDocument, type InferSchemaType, type Model } from 'mongoose';

export const MEDIA_PURPOSES = [
  'logo',
  'pharmacist_photo',
  'licence_document',
  'pharmacist_document',
  'pharmacy_document',
] as const;
export type MediaPurpose = (typeof MEDIA_PURPOSES)[number];

/** Purposes whose files may be served on public routes. Everything else is private. */
export const PUBLIC_PURPOSES: readonly MediaPurpose[] = ['logo', 'pharmacist_photo'];

const mediaAssetSchema = new Schema(
  {
    pharmacy: { type: Schema.Types.ObjectId, ref: 'Pharmacy', required: true, index: true },
    purpose: { type: String, enum: MEDIA_PURPOSES, required: true },
    visibility: { type: String, enum: ['public', 'private'], required: true },
    storageProvider: { type: String, enum: ['local', 'cloudinary'], required: true },
    storageKey: { type: String, required: true },
    originalName: { type: String, trim: true, maxlength: 200, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true, min: 1 },
    checksum: { type: String, required: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true },
);

export type MediaAssetAttrs = InferSchemaType<typeof mediaAssetSchema>;
export type MediaAssetDoc = HydratedDocument<MediaAssetAttrs>;
export const MediaAsset: Model<MediaAssetAttrs> = model<MediaAssetAttrs>('MediaAsset', mediaAssetSchema);
