import type { Request, Response } from 'express';
import { recordAudit } from '../services/audit.service';
import { generateQr, resolvePublicUrl } from '../services/qr.service';
import { getUserPharmacy } from '../services/tenant.service';
import { sendSuccess } from '../utils/response';

export async function getQrInfo(req: Request, res: Response) {
  const pharmacy = await getUserPharmacy(req);
  let target: { url: string; source: 'settings' | 'environment' } | null = null;
  try {
    target = resolvePublicUrl(pharmacy);
  } catch {
    target = null;
  }

  const preview = target ? await generateQr(target.url, 512, 2) : null;
  return sendSuccess(res, {
    pharmacyName: pharmacy.name,
    url: target?.url ?? '',
    urlSource: target?.source ?? null,
    lastGeneratedAt: pharmacy.qr?.lastGeneratedAt ?? null,
    generatedForUrl: pharmacy.qr?.generatedForUrl ?? '',
    upToDate: Boolean(target && pharmacy.qr?.generatedForUrl === target.url && pharmacy.qr?.lastGeneratedAt),
    preview,
  });
}

export async function generateQrCode(req: Request, res: Response) {
  const pharmacy = await getUserPharmacy(req);
  const { size, margin } = req.body as { size: number; margin: number };
  const target = resolvePublicUrl(pharmacy);
  const qr = await generateQr(target.url, size, margin);

  const now = new Date();
  pharmacy.set('qr', { lastGeneratedAt: now, generatedForUrl: target.url });
  await pharmacy.save();

  await recordAudit(req, {
    action: 'qr.generated',
    entity: 'pharmacy',
    entityId: String(pharmacy._id),
    summary: `Generated QR code for ${target.url}`,
  });

  return sendSuccess(res, {
    pharmacyName: pharmacy.name,
    url: target.url,
    urlSource: target.source,
    generatedAt: now,
    ...qr,
  });
}
