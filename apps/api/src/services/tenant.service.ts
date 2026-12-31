import type { Request } from 'express';
import { Pharmacy, type PharmacyDoc } from '../models';
import { ApiError } from '../utils/ApiError';

/**
 * Tenant resolution.
 *
 * Phase 1 serves exactly one pharmacy, so public requests resolve to the
 * single Pharmacy document. Admin requests always resolve through the signed-in
 * user's pharmacy reference. In Phase 2 only `getPublicPharmacy` needs to
 * change (e.g. resolve by host name or slug); every query below it is already
 * scoped by pharmacy id.
 */
export async function getPublicPharmacy(): Promise<PharmacyDoc> {
  const pharmacy = await Pharmacy.findOne().sort({ createdAt: 1 });
  if (!pharmacy) throw ApiError.notFound('The pharmacy profile has not been set up yet.');
  return pharmacy;
}

export async function getUserPharmacy(req: Request): Promise<PharmacyDoc> {
  if (!req.user) throw ApiError.unauthenticated();
  const pharmacy = await Pharmacy.findById(req.user.pharmacyId);
  if (!pharmacy) throw ApiError.notFound('The pharmacy profile for this account could not be found.');
  return pharmacy;
}

export async function touchInventoryTimestamp(pharmacyId: unknown, at: Date = new Date()): Promise<void> {
  await Pharmacy.updateOne({ _id: pharmacyId }, { $set: { inventoryLastUpdatedAt: at } });
}
