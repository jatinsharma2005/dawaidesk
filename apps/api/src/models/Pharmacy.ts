import { Schema, model, type HydratedDocument, type InferSchemaType, type Model } from 'mongoose';

export const PHARMACY_CATEGORIES = ['retail', 'hospital', 'other'] as const;
export type PharmacyCategory = (typeof PHARMACY_CATEGORIES)[number];
export const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

const addressSchema = new Schema(
  {
    line1: { type: String, trim: true, maxlength: 200, default: '' },
    line2: { type: String, trim: true, maxlength: 200, default: '' },
    locality: { type: String, trim: true, maxlength: 120, default: '' },
    city: { type: String, trim: true, maxlength: 80, default: '' },
    district: { type: String, trim: true, maxlength: 80, default: '' },
    state: { type: String, trim: true, maxlength: 80, default: '' },
    pincode: { type: String, trim: true, maxlength: 6, default: '', match: [/^(\d{6})?$/, 'PIN code must be 6 digits'] },
    country: { type: String, trim: true, maxlength: 60, default: 'India' },
  },
  { _id: false },
);

const hoursSchema = new Schema(
  {
    day: { type: String, enum: WEEKDAYS, required: true },
    open: { type: String, match: /^([01]\d|2[0-3]):[0-5]\d$/, default: '09:00' },
    close: { type: String, match: /^([01]\d|2[0-3]):[0-5]\d$/, default: '21:00' },
    closed: { type: Boolean, default: false },
  },
  { _id: false },
);

const documentRefSchema = new Schema(
  {
    asset: { type: Schema.Types.ObjectId, ref: 'MediaAsset', required: true },
    label: { type: String, trim: true, maxlength: 120, required: true },
  },
  { _id: true, timestamps: { createdAt: true, updatedAt: false } },
);

/**
 * The Pharmacy document is the tenant root. In Phase 1 there is exactly one;
 * every other collection already carries a `pharmacy` reference so Phase 2 can
 * resolve the tenant per request instead of using the singleton.
 */
const pharmacySchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 150 },
    slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 160 },
    category: { type: String, enum: PHARMACY_CATEGORIES, required: true, default: 'retail' },
    categoryLabel: { type: String, trim: true, maxlength: 120, default: '' },
    tagline: { type: String, trim: true, maxlength: 200, default: '' },
    about: { type: String, trim: true, maxlength: 3000, default: '' },
    establishedYear: { type: Number, min: 1900, max: 2100 },
    licenceHolderName: { type: String, trim: true, maxlength: 150, default: '' },
    address: { type: addressSchema, default: () => ({}) },
    contact: {
      phone: { type: String, trim: true, maxlength: 20, default: '' },
      alternatePhone: { type: String, trim: true, maxlength: 20, default: '' },
      email: { type: String, trim: true, lowercase: true, maxlength: 254, default: '' },
    },
    operatingHours: { type: [hoursSchema], default: [] },
    hoursNote: { type: String, trim: true, maxlength: 200, default: '' },
    logo: { type: Schema.Types.ObjectId, ref: 'MediaAsset', default: null },
    documents: { type: [documentRefSchema], default: [] },
    website: {
      publicUrl: { type: String, trim: true, maxlength: 300, default: '' },
    },
    map: {
      embedUrl: { type: String, trim: true, maxlength: 1000, default: '' },
      directionsUrl: { type: String, trim: true, maxlength: 1000, default: '' },
    },
    disclosure: {
      /** Enables the hospital-pharmacy disclosure section. Only meaningful when category = hospital. */
      hospitalModeEnabled: { type: Boolean, default: false },
      showGenericName: { type: Boolean, default: true },
      showPtr: { type: Boolean, default: false },
      showPtc: { type: Boolean, default: false },
      publicNote: { type: String, trim: true, maxlength: 600, default: '' },
    },
    inventoryReviewIntervalDays: { type: Number, min: 1, max: 90, default: 7 },
    inventoryLastUpdatedAt: { type: Date, default: null },
    qr: {
      lastGeneratedAt: { type: Date, default: null },
      generatedForUrl: { type: String, default: '' },
    },
    /** True for the fictional seed pharmacy. Drives the public "demonstration data" banner. */
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true },
);

pharmacySchema.index({ slug: 1 }, { unique: true });

export type PharmacyAttrs = InferSchemaType<typeof pharmacySchema>;
export type PharmacyDoc = HydratedDocument<PharmacyAttrs>;
export const Pharmacy: Model<PharmacyAttrs> = model<PharmacyAttrs>('Pharmacy', pharmacySchema);
