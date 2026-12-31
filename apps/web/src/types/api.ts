export type PharmacyCategory = 'retail' | 'hospital' | 'other';
export type Weekday = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export type VerificationStatus = 'not_submitted' | 'document_uploaded' | 'pending_verification' | 'verified' | 'rejected';
export type Availability = 'in_stock' | 'limited' | 'out_of_stock';
export type RegistrationStatus = 'active' | 'expired' | 'suspended' | 'unknown';
export type Role = 'owner' | 'admin' | 'staff';

export interface Address {
  line1: string;
  line2: string;
  locality: string;
  city: string;
  district: string;
  state: string;
  pincode: string;
  country: string;
}

export interface OperatingHour {
  day: Weekday;
  open: string;
  close: string;
  closed: boolean;
}

export interface MediaAssetDto {
  id: string;
  url: string;
  originalName: string;
  mimeType: string;
  size: number;
  purpose: string;
  visibility: string;
  createdAt: string;
}

export interface DisclosureSettings {
  hospitalModeEnabled: boolean;
  showGenericName: boolean;
  showPtr: boolean;
  showPtc: boolean;
  publicNote: string;
}

export interface PublicPharmacy {
  name: string;
  category: PharmacyCategory;
  categoryLabel: string;
  tagline: string;
  about: string;
  establishedYear: number | null;
  licenceHolderName: string;
  address: Address;
  contact: { phone: string; alternatePhone: string; email: string };
  operatingHours: OperatingHour[];
  hoursNote: string;
  logoUrl: string | null;
  website: { publicUrl: string };
  map: { embedUrl: string; directionsUrl: string };
  disclosure: DisclosureSettings;
  inventoryReviewIntervalDays: number;
  inventoryLastUpdatedAt: string | null;
  isDemo: boolean;
  updatedAt: string;
}

export interface AdminPharmacy extends Omit<PublicPharmacy, 'logoUrl'> {
  id: string;
  slug: string;
  logo: MediaAssetDto | null;
  documents: Array<{ id: string; label: string; asset: MediaAssetDto | null; createdAt: string }>;
  qr: { lastGeneratedAt: string | null; generatedForUrl: string };
}

export interface PublicLicence {
  id: string;
  licenceType: string;
  licenceNumber: string;
  licenceHolderName: string;
  premisesAddress: string;
  issueDate: string | null;
  expiryDate: string | null;
  licensingAuthority: string;
  verificationStatus: VerificationStatus;
  reviewedAt: string | null;
  updatedAt: string;
}

export interface AdminLicence extends PublicLicence {
  document: MediaAssetDto | null;
  verification: { reviewedBy: string | null; reviewedAt: string | null; note: string };
  internalNotes: string;
  isPublished: boolean;
  createdAt: string;
}

export interface PublicPharmacist {
  id: string;
  fullName: string;
  photoUrl: string | null;
  qualification: string;
  registrationNumber: string;
  stateCouncil: string;
  registrationStatus: RegistrationStatus;
  registrationValidUntil: string | null;
  effectiveFrom: string | null;
  professionalSummary: string;
  isPrimary: boolean;
  verificationStatus: VerificationStatus;
  reviewedAt: string | null;
  updatedAt: string;
}

export interface AdminPharmacist extends Omit<PublicPharmacist, 'photoUrl'> {
  photo: MediaAssetDto | null;
  document: MediaAssetDto | null;
  effectiveTo: string | null;
  verification: { reviewedBy: string | null; reviewedAt: string | null; note: string };
  consent: { publicDisplay: boolean; recordedAt: string | null; method: string };
  isPublished: boolean;
  internalNotes: string;
  createdAt: string;
}

export interface PublicInventoryItem {
  id: string;
  name: string;
  brandName: string;
  genericName: string;
  manufacturer: string;
  category: string;
  packSize: string;
  strength: string;
  dosageForm: string;
  availability: Availability;
  publicDescription: string;
  updatedAt: string;
  disclosure?: { ptr?: number | null; ptc?: number | null };
}

export interface AdminInventoryItem extends Omit<PublicInventoryItem, 'disclosure'> {
  isPublished: boolean;
  hospitalDisclosure: { ptr: number | null; ptc: number | null };
  internal: { purchaseCost: number | null; supplier: string; notes: string };
  availabilityUpdatedAt: string;
  createdAt: string;
}

export interface PublicSiteData {
  pharmacy: PublicPharmacy;
  licences: PublicLicence[];
  pharmacists: PublicPharmacist[];
  inventoryPreview: PublicInventoryItem[];
  inventoryCount: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  lastLoginAt: string | null;
  permissions: string[];
}

export interface AdminUserAccount {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface LegalReference {
  sourceTitle: string;
  authority: string;
  orderNumber: string;
  publicationDate: string;
  effectiveDate: string;
  applicability: string;
  requirementText: string;
  url: string;
  notes: string;
}

export interface ComplianceItemDto {
  id: string;
  key: string;
  title: string;
  description: string;
  group: string;
  requirementLevel: 'legally_required' | 'conditionally_required' | 'recommended' | 'pending_verification';
  proposedLevel: 'legally_required' | 'conditionally_required' | 'recommended' | null;
  sourceVerification: 'official_source_verified' | 'secondary_source_only' | 'not_verified' | 'not_applicable';
  legalReference: LegalReference;
  appliesTo: 'all' | 'retail' | 'hospital' | 'other';
  automatic: boolean;
  actionPath: string;
  enabled: boolean;
  manualStatus: 'not_set' | 'complete' | 'action_required' | 'not_applicable';
  adminNote: string;
  reviewIntervalDays: number;
  lastReviewedAt: string | null;
  nextReviewAt: string | null;
  status: 'complete' | 'incomplete' | 'needs_review' | 'review_due' | 'not_applicable' | 'disabled';
  missing: string[];
}

export interface ComplianceReport {
  items: ComplianceItemDto[];
  summary: {
    total: number;
    complete: number;
    incomplete: number;
    needsReview: number;
    pendingLegalVerification: number;
  };
  inventory: {
    lastUpdatedAt: string | null;
    reviewIntervalDays: number;
    nextReviewAt: string | null;
  };
}

export interface PublicComplianceData {
  pharmacy: PublicPharmacy;
  licences: PublicLicence[];
  pharmacists: PublicPharmacist[];
  inventory: {
    lastUpdatedAt: string | null;
    reviewIntervalDays: number;
    nextReviewAt: string | null;
  };
  disclosureStandards: Array<{
    key: string;
    title: string;
    group: string;
    requirementLevel: ComplianceItemDto['requirementLevel'];
    sourceVerification: ComplianceItemDto['sourceVerification'];
    legalReference: Pick<LegalReference, 'sourceTitle' | 'authority' | 'orderNumber' | 'applicability' | 'notes'>;
  }>;
}

export interface OverviewData {
  pharmacy: { name: string; category: PharmacyCategory; updatedAt: string; isDemo: boolean };
  completion: {
    percent: number;
    done: number;
    total: number;
    missing: Array<{ label: string; href: string }>;
  };
  inventory: {
    total: number;
    published: number;
    inStock: number;
    limited: number;
    outOfStock: number;
    lastUpdatedAt: string | null;
    nextReviewAt: string | null;
  };
  compliance: ComplianceReport['summary'] & {
    outstanding: Array<{
      id: string;
      title: string;
      status: string;
      actionPath: string;
      requirementLevel: string;
    }>;
  };
  recentActivity: Array<{
    id: string;
    action: string;
    entity: string;
    summary: string;
    userName: string;
    createdAt: string;
  }>;
  notifications: Array<{
    id: string;
    level: 'warning' | 'info' | 'critical';
    message: string;
    href: string;
  }>;
}

export interface AuditLogDto {
  id: string;
  userId: string | null;
  userName: string;
  userEmail: string;
  userRole: string;
  action: string;
  entity: string;
  entityId: string | null;
  summary: string;
  changes: string[];
  createdAt: string;
}

export interface QrInfoDto {
  pharmacyName: string;
  url: string;
  urlSource: 'settings' | 'environment' | null;
  lastGeneratedAt: string | null;
  generatedForUrl: string;
  upToDate: boolean;
  preview: { png: string; svg: string } | null;
}

export interface ImportPreviewDto {
  fileName: string;
  headers: string[];
  mapping: Record<string, string | null>;
  unmappedHeaders: string[];
  missingRequired: string[];
  counts: {
    total: number;
    valid: number;
    existing: number;
    duplicateInFile: number;
    invalid: number;
  };
  rows: Array<{
    rowNumber: number;
    data: Record<string, unknown>;
    status: 'valid' | 'invalid' | 'duplicate_in_file' | 'existing';
    errors: Array<{ field: string; message: string }>;
  }>;
}

export interface ImportConfirmResult {
  created: number;
  updated: number;
  skipped: number;
  rejectedCount: number;
  rejected: Array<{ rowNumber: number; name: string; errors: Array<{ field: string; message: string }> }>;
}
