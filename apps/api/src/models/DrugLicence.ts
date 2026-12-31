import { Schema, model, type HydratedDocument, type InferSchemaType, type Model } from 'mongoose';
import { VERIFICATION_STATUSES, verificationSchema } from './verification';

const drugLicenceSchema = new Schema(
  {
    pharmacy: { type: Schema.Types.ObjectId, ref: 'Pharmacy', required: true, index: true },
    licenceType: { type: String, required: true, trim: true, maxlength: 80 },
    licenceNumber: { type: String, required: true, trim: true, maxlength: 80 },
    licenceHolderName: { type: String, required: true, trim: true, maxlength: 150 },
    premisesAddress: { type: String, required: true, trim: true, maxlength: 400 },
    issueDate: { type: Date, default: null },
    expiryDate: { type: Date, default: null },
    licensingAuthority: { type: String, trim: true, maxlength: 200, default: '' },
    document: { type: Schema.Types.ObjectId, ref: 'MediaAsset', default: null },
    verificationStatus: { type: String, enum: VERIFICATION_STATUSES, default: 'not_submitted' },
    verification: { type: verificationSchema, default: () => ({}) },
    /** Private notes — never returned by public endpoints. */
    internalNotes: { type: String, trim: true, maxlength: 2000, default: '' },
    isPublished: { type: Boolean, default: false },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

drugLicenceSchema.index({ pharmacy: 1, licenceNumber: 1 }, { unique: true });

drugLicenceSchema.pre('validate', function (next) {
  if (this.expiryDate && this.issueDate && this.expiryDate < this.issueDate) {
    this.invalidate('expiryDate', 'Expiry date cannot be before the issue date');
  }
  next();
});

export type DrugLicenceAttrs = InferSchemaType<typeof drugLicenceSchema>;
export type DrugLicenceDoc = HydratedDocument<DrugLicenceAttrs>;
export const DrugLicence: Model<DrugLicenceAttrs> = model<DrugLicenceAttrs>('DrugLicence', drugLicenceSchema);
