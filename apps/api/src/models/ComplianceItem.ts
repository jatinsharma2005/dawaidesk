import { Schema, model, type HydratedDocument, type InferSchemaType, type Model } from 'mongoose';

/**
 * legally_required       – a verified legal source makes this mandatory
 * conditionally_required – mandatory only for some pharmacy categories/situations
 * recommended            – good practice; no mandatory source
 * pending_verification   – reported as mandatory, but the original signed
 *                          direction has not been verified yet
 */
export const REQUIREMENT_LEVELS = ['legally_required', 'conditionally_required', 'recommended', 'pending_verification'] as const;
export const PROPOSED_LEVELS = ['legally_required', 'conditionally_required', 'recommended'] as const;
/** How the legal reference itself has been checked. */
export const SOURCE_VERIFICATION = ['official_source_verified', 'secondary_source_only', 'not_verified', 'not_applicable'] as const;
export const COMPLIANCE_APPLIES_TO = ['all', 'retail', 'hospital', 'other'] as const;
export const MANUAL_STATUSES = ['not_set', 'complete', 'action_required', 'not_applicable'] as const;
export const AUTO_CHECKS = [
  'pharmacy_identity',
  'drug_licence',
  'licence_holder',
  'premises_address',
  'pharmacist_info',
  'pharmacist_photo',
  'pharmacist_registration',
  'weekly_stock_update',
  'public_website',
  'qr_ready',
  'hospital_disclosures',
] as const;
export type AutoCheck = (typeof AUTO_CHECKS)[number];

const legalReferenceSchema = new Schema(
  {
    sourceTitle: { type: String, trim: true, maxlength: 300, default: '' },
    authority: { type: String, trim: true, maxlength: 200, default: '' },
    orderNumber: { type: String, trim: true, maxlength: 120, default: '' },
    publicationDate: { type: String, trim: true, maxlength: 60, default: '' },
    effectiveDate: { type: String, trim: true, maxlength: 60, default: '' },
    applicability: { type: String, trim: true, maxlength: 300, default: '' },
    requirementText: { type: String, trim: true, maxlength: 2000, default: '' },
    url: { type: String, trim: true, maxlength: 500, default: '' },
    notes: { type: String, trim: true, maxlength: 1000, default: '' },
  },
  { _id: false },
);

const complianceItemSchema = new Schema(
  {
    pharmacy: { type: Schema.Types.ObjectId, ref: 'Pharmacy', required: true },
    key: { type: String, required: true, trim: true, maxlength: 80 },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    group: { type: String, trim: true, maxlength: 60, default: 'General' },
    requirementLevel: { type: String, enum: REQUIREMENT_LEVELS, required: true },
    /** What the level is expected to become once the legal source is verified. */
    proposedLevel: { type: String, enum: [...PROPOSED_LEVELS, null], default: null },
    sourceVerification: { type: String, enum: SOURCE_VERIFICATION, default: 'not_verified' },
    legalReference: { type: legalReferenceSchema, default: () => ({}) },
    appliesTo: { type: String, enum: COMPLIANCE_APPLIES_TO, default: 'all' },
    autoCheck: { type: String, enum: [...AUTO_CHECKS, null], default: null },
    actionPath: { type: String, trim: true, maxlength: 120, default: '/admin' },
    enabled: { type: Boolean, default: true },
    manualStatus: { type: String, enum: MANUAL_STATUSES, default: 'not_set' },
    adminNote: { type: String, trim: true, maxlength: 1000, default: '' },
    reviewIntervalDays: { type: Number, min: 0, max: 365, default: 0 },
    lastReviewedAt: { type: Date, default: null },
    lastReviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true },
);

complianceItemSchema.index({ pharmacy: 1, key: 1 }, { unique: true });
complianceItemSchema.index({ pharmacy: 1, sortOrder: 1 });

export type ComplianceItemAttrs = InferSchemaType<typeof complianceItemSchema>;
export type ComplianceItemDoc = HydratedDocument<ComplianceItemAttrs>;
export const ComplianceItem: Model<ComplianceItemAttrs> = model<ComplianceItemAttrs>('ComplianceItem', complianceItemSchema);
