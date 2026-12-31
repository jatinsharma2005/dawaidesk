import multer from 'multer';
import { ApiError } from '../utils/ApiError';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB for images and documents
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024; // 2 MB for inventory spreadsheets

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const DOCUMENT_TYPES = ['application/pdf', ...IMAGE_TYPES];

export const ALLOWED_TYPES_BY_PURPOSE: Record<string, string[]> = {
  logo: IMAGE_TYPES,
  pharmacist_photo: IMAGE_TYPES,
  licence_document: DOCUMENT_TYPES,
  pharmacist_document: DOCUMENT_TYPES,
  pharmacy_document: DOCUMENT_TYPES,
};

export const mediaUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1, fields: 5 },
});

export const importUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMPORT_BYTES, files: 1, fields: 5 },
});

/**
 * Detects the real file type from magic bytes. The browser-provided MIME type
 * and file extension are never trusted on their own.
 */
export function sniffMimeType(buf: Buffer): string | null {
  if (buf.length < 4) return null;
  if (buf.subarray(0, 5).toString('ascii') === '%PDF-') return 'application/pdf';
  if (buf[0] === 0x89 && buf.subarray(1, 4).toString('ascii') === 'PNG') return 'image/png';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  if (buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04) return 'application/zip';
  return null;
}

export function assertAllowedFile(file: Express.Multer.File | undefined, allowed: string[]): string {
  if (!file) throw ApiError.badRequest('Please choose a file to upload.');
  const detected = sniffMimeType(file.buffer);
  if (!detected || !allowed.includes(detected)) {
    throw new ApiError(
      415,
      'UNSUPPORTED_MEDIA_TYPE',
      `This file type is not allowed. Accepted: ${allowed.map((t) => t.split('/')[1].toUpperCase()).join(', ')}.`,
    );
  }
  return detected;
}

export function safeFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? 'file';
  return base.replace(/[^a-zA-Z0-9._ -]/g, '_').slice(0, 120) || 'file';
}
