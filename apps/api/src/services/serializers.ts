/**
 * Public serializers.
 *
 * These are the ONLY shapes that leave the API on unauthenticated routes.
 * They use explicit allow-lists, so new internal fields added to a model are
 * never exposed by accident.
 */
import type { DrugLicenceDoc, InventoryDoc, PharmacistDoc, PharmacyDoc } from '../models';
import { mediaUrl } from './media.service';

type Lean<T> = T | (Record<string, unknown> & Partial<T>);

const id = (v: unknown) => String((v as { _id?: unknown })?._id ?? v);

export function hospitalDisclosureActive(pharmacy: PharmacyDoc): boolean {
  return pharmacy.category === 'hospital' && Boolean(pharmacy.disclosure?.hospitalModeEnabled);
}

export function publicPharmacy(p: PharmacyDoc) {
  const hospitalMode = hospitalDisclosureActive(p);
  return {
    name: p.name,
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
    logoUrl: p.logo ? `/api/media/${id(p.logo)}` : null,
    website: { publicUrl: p.website?.publicUrl ?? '' },
    map: p.map,
    disclosure: {
      hospitalModeEnabled: hospitalMode,
      showGenericName: hospitalMode ? Boolean(p.disclosure?.showGenericName) : false,
      showPtr: hospitalMode ? Boolean(p.disclosure?.showPtr) : false,
      showPtc: hospitalMode ? Boolean(p.disclosure?.showPtc) : false,
      publicNote: hospitalMode ? p.disclosure?.publicNote ?? '' : '',
    },
    inventoryReviewIntervalDays: p.inventoryReviewIntervalDays,
    inventoryLastUpdatedAt: p.inventoryLastUpdatedAt ?? null,
    isDemo: p.isDemo,
    updatedAt: p.updatedAt,
  };
}

export function publicLicence(l: Lean<DrugLicenceDoc>) {
  return {
    id: id(l),
    licenceType: l.licenceType,
    licenceNumber: l.licenceNumber,
    licenceHolderName: l.licenceHolderName,
    premisesAddress: l.premisesAddress,
    issueDate: l.issueDate ?? null,
    expiryDate: l.expiryDate ?? null,
    licensingAuthority: l.licensingAuthority ?? '',
    verificationStatus: l.verificationStatus,
    reviewedAt: (l.verification as { reviewedAt?: Date } | undefined)?.reviewedAt ?? null,
    updatedAt: l.updatedAt,
  };
}

export function publicPharmacist(p: Lean<PharmacistDoc>) {
  return {
    id: id(p),
    fullName: p.fullName,
    photoUrl: p.photo ? `/api/media/${id(p.photo)}` : null,
    qualification: p.qualification,
    registrationNumber: p.registrationNumber,
    stateCouncil: p.stateCouncil,
    registrationStatus: p.registrationStatus,
    registrationValidUntil: p.registrationValidUntil ?? null,
    effectiveFrom: p.effectiveFrom ?? null,
    professionalSummary: p.professionalSummary ?? '',
    isPrimary: Boolean(p.isPrimary),
    verificationStatus: p.verificationStatus,
    reviewedAt: (p.verification as { reviewedAt?: Date } | undefined)?.reviewedAt ?? null,
    updatedAt: p.updatedAt,
  };
}

export function publicInventoryItem(item: Lean<InventoryDoc>, disclosure: ReturnType<typeof publicPharmacy>['disclosure']) {
  const hd = item.hospitalDisclosure as { ptr?: number | null; ptc?: number | null } | undefined;
  return {
    id: id(item),
    name: item.name,
    brandName: item.brandName ?? '',
    genericName: item.genericName ?? '',
    manufacturer: item.manufacturer,
    category: item.category ?? '',
    packSize: item.packSize,
    strength: item.strength ?? '',
    dosageForm: item.dosageForm,
    availability: item.availability,
    publicDescription: item.publicDescription ?? '',
    updatedAt: item.updatedAt,
    ...(disclosure.hospitalModeEnabled
      ? {
          disclosure: {
            ...(disclosure.showPtr ? { ptr: hd?.ptr ?? null } : {}),
            ...(disclosure.showPtc ? { ptc: hd?.ptc ?? null } : {}),
          },
        }
      : {}),
  };
}

export { mediaUrl };
