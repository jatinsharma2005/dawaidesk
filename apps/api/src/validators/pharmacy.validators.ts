import { z } from 'zod';
import { PHARMACY_CATEGORIES, WEEKDAYS } from '../models/Pharmacy';
import { objectId, optionalObjectId, optionalText, requiredText } from '../utils/sanitize';

export const phone = z
  .string()
  .trim()
  .max(20)
  .refine((v) => v === '' || /^\+?[0-9 ()-]{7,20}$/.test(v), 'Enter a valid phone number');

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use 24-hour HH:MM format');

export const operatingHoursSchema = z
  .array(
    z
      .object({
        day: z.enum(WEEKDAYS),
        open: time,
        close: time,
        closed: z.boolean(),
      })
      .refine((h) => h.closed || h.open < h.close, { message: 'Closing time must be after opening time', path: ['close'] }),
  )
  .max(7)
  .refine((rows) => new Set(rows.map((r) => r.day)).size === rows.length, 'Each day can only appear once');

export const updatePharmacySchema = z.object({
  name: requiredText(150, 'Pharmacy name').optional(),
  category: z.enum(PHARMACY_CATEGORIES).optional(),
  categoryLabel: optionalText(120),
  tagline: optionalText(200),
  about: optionalText(3000),
  establishedYear: z.union([z.number().int().min(1900).max(2100), z.null()]).optional(),
  licenceHolderName: optionalText(150),
  address: z
    .object({
      line1: optionalText(200),
      line2: optionalText(200),
      locality: optionalText(120),
      city: optionalText(80),
      district: optionalText(80),
      state: optionalText(80),
      pincode: z
        .string()
        .trim()
        .refine((v) => v === '' || /^\d{6}$/.test(v), 'PIN code must be 6 digits')
        .optional(),
      country: optionalText(60),
    })
    .optional(),
  contact: z
    .object({
      phone: phone.optional(),
      alternatePhone: phone.optional(),
      email: z.union([z.string().trim().toLowerCase().email('Enter a valid email address').max(254), z.literal('')]).optional(),
    })
    .optional(),
  operatingHours: operatingHoursSchema.optional(),
  hoursNote: optionalText(200),
  logo: optionalObjectId,
  documents: z
    .array(z.object({ asset: objectId, label: requiredText(120, 'Document label') }))
    .max(20)
    .optional(),
});

const httpUrl = z
  .string()
  .trim()
  .max(300)
  .refine((v) => {
    if (v === '') return true;
    try {
      const u = new URL(v);
      return u.protocol === 'https:' || u.protocol === 'http:';
    } catch {
      return false;
    }
  }, 'Enter a full URL starting with https://');

export const updateSettingsSchema = z.object({
  website: z.object({ publicUrl: httpUrl }).partial().optional(),
  map: z
    .object({
      embedUrl: z
        .string()
        .trim()
        .max(1000)
        .refine(
          (v) => v === '' || /^https:\/\/(www\.)?google\.[a-z.]+\/maps\/embed\?/.test(v),
          'Paste the "Embed a map" URL from Google Maps (starts with https://www.google.com/maps/embed?)',
        ),
      directionsUrl: z
        .string()
        .trim()
        .max(1000)
        .refine((v) => v === '' || /^https:\/\//.test(v), 'Enter a full URL starting with https://'),
    })
    .partial()
    .optional(),
  disclosure: z
    .object({
      hospitalModeEnabled: z.boolean(),
      showGenericName: z.boolean(),
      showPtr: z.boolean(),
      showPtc: z.boolean(),
      publicNote: optionalText(600),
    })
    .partial()
    .optional(),
  inventoryReviewIntervalDays: z.number().int().min(1).max(90).optional(),
});
