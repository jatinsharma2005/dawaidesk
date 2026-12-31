import { Schema } from 'mongoose';

/**
 * Verification lifecycle shared by licences and pharmacists.
 *
 * not_submitted        – no supporting document on file
 * document_uploaded    – a document exists, but nobody has asked for review
 * pending_verification – submitted for review by the owner
 * verified             – the owner attests that details match the original document
 * rejected             – details did not match; must be corrected
 *
 * "verified" is an internal attestation by the pharmacy, never a government
 * verification, and the public site words it that way.
 */
export const VERIFICATION_STATUSES = [
  'not_submitted',
  'document_uploaded',
  'pending_verification',
  'verified',
  'rejected',
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const verificationSchema = new Schema(
  {
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    note: { type: String, trim: true, maxlength: 1000, default: '' },
  },
  { _id: false },
);
