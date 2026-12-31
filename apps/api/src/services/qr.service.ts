import QRCode from 'qrcode';
import { env } from '../config/env';
import type { PharmacyDoc } from '../models';
import { ApiError } from '../utils/ApiError';

export function resolvePublicUrl(pharmacy: PharmacyDoc): { url: string; source: 'settings' | 'environment' } {
  if (pharmacy.website?.publicUrl) return { url: pharmacy.website.publicUrl, source: 'settings' };
  if (env.PUBLIC_SITE_URL) return { url: env.PUBLIC_SITE_URL, source: 'environment' };
  throw ApiError.precondition('Add the public website URL in Settings before generating a QR code.');
}

export async function generateQr(url: string, size: number, margin: number) {
  const color = { dark: '#252622', light: '#FFFFFF' };
  const [png, svg] = await Promise.all([
    QRCode.toDataURL(url, { width: size, margin, errorCorrectionLevel: 'M', color }),
    QRCode.toString(url, { type: 'svg', margin, errorCorrectionLevel: 'M', color }),
  ]);
  return { png, svg };
}
