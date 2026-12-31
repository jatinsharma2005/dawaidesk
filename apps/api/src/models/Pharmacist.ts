import { Schema, model, type HydratedDocument, type InferSchemaType, type Model } from 'mongoose';
import { VERIFICATION_STATUSES, verificationSchema } from './verification';

export const REGISTRATION_STATUSES = ['active', 'expired', 'suspended', 'unknown'] as const;

const pharmacistSchema = new Schema(
  {
    pharmacy: { type: Schema.Types.ObjectId, ref: 'Pharmacy', required: true, index: true },
    fullName: { type: String, required: true, trim: true, maxlength: 150 },
    photo: { type: Schema.Types.ObjectId, ref: 'MediaAsset', default: null },
    qualification: { type: String, required: true, trim: true, maxlength: 120 },
    registrationNumber: { type: String, required: true, trim: true, maxlength: 80 },
    stateCouncil: { type: String, required: true, trim: true, maxlength: 150 },
    registrationStatus: { type: String, enum: REGISTRATION_STATUSES, default: 'unknown' },
    registrationValidUntil: { type: Date, default: null },
    /** Period during which this pharmacist is attached to the pharmacy. */
    effectiveFrom: { type: Date, default: null },
    effectiveTo: { type: Date, default: null },
    professionalSummary: { type: String, trim: true, maxlength: 800, default: '' },
    document: { type: Schema.Types.ObjectId, ref: 'MediaAsset', default: null },
    verificationStatus: { type: String, enum: VERIFICATION_STATUSES, default: 'not_submitted' },
    verification: { type: verificationSchema, default: () => ({}) },
    /** Recorded consent from the pharmacist to display their details publicly. */
    consent: {
      publicDisplay: { type: Boolean, default: false },
      recordedAt: { type: Date, default: null },
      recordedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
      method: { type: String, trim: true, maxlength: 200, default: '' },
    },
    isPrimary: { type: Boolean, default: false },
    isPublished: { type: Boolean, default: false },
    internalNotes: { type: String, trim: true, maxlength: 2000, default: '' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

pharmacistSchema.index({ pharmacy: 1, registrationNumber: 1, stateCouncil: 1 }, { unique: true });

pharmacistSchema.pre('validate', function (next) {
  if (this.effectiveTo && this.effectiveFrom && this.effectiveTo < this.effectiveFrom) {
    this.invalidate('effectiveTo', 'End date cannot be before the start date');
  }
  next();
});

export type PharmacistAttrs = InferSchemaType<typeof pharmacistSchema>;
export type PharmacistDoc = HydratedDocument<PharmacistAttrs>;
export const Pharmacist: Model<PharmacistAttrs> = model<PharmacistAttrs>('Pharmacist', pharmacistSchema);
