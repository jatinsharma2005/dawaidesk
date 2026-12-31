import { z } from 'zod';
import { REGISTRATION_STATUSES } from '../models/Pharmacist';
import { isoDate, optionalObjectId, optionalText, requiredText } from '../utils/sanitize';

export const verificationActionSchema = z.object({
  action: z.enum(['submit', 'verify', 'reject', 'reset']),
  note: optionalText(1000),
});

export const publishSchema = z.object({ isPublished: z.boolean() });

export const createLicenceSchema = z.object({
  licenceType: requiredText(80, 'Licence type'),
  licenceNumber: requiredText(80, 'Licence number'),
  licenceHolderName: requiredText(150, 'Licence-holder name'),
  premisesAddress: requiredText(400, 'Premises address'),
  issueDate: isoDate,
  expiryDate: isoDate,
  licensingAuthority: optionalText(200),
  document: optionalObjectId,
  internalNotes: optionalText(2000),
});

export const updateLicenceSchema = createLicenceSchema.partial();

export const createPharmacistSchema = z.object({
  fullName: requiredText(150, 'Full name'),
  qualification: requiredText(120, 'Qualification'),
  registrationNumber: requiredText(80, 'Registration number'),
  stateCouncil: requiredText(150, 'State Pharmacy Council'),
  registrationStatus: z.enum(REGISTRATION_STATUSES).default('unknown'),
  registrationValidUntil: isoDate,
  effectiveFrom: isoDate,
  effectiveTo: isoDate,
  professionalSummary: optionalText(800),
  photo: optionalObjectId,
  document: optionalObjectId,
  isPrimary: z.boolean().optional(),
  internalNotes: optionalText(2000),
});

export const updatePharmacistSchema = createPharmacistSchema.partial().extend({
  registrationStatus: z.enum(REGISTRATION_STATUSES).optional(),
});

export const consentSchema = z.object({
  publicDisplay: z.boolean(),
  method: optionalText(200),
});
