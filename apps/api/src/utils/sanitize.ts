import { z } from 'zod';
import { Types } from 'mongoose';

/** Escape user input before using it inside a RegExp. */
export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Remove HTML tags and control characters from free text. React escapes output,
 *  but stripping markup at the edge keeps stored data clean for every consumer. */
export function stripMarkup(input: string): string {
  return input
    .replace(/<[^>]*>/g, '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
}

/** Zod helper for plain text fields. */
export const text = (max: number) => z.string().max(max * 2).transform(stripMarkup).pipe(z.string().max(max));
export const requiredText = (max: number, label = 'This field') =>
  z
    .string({ required_error: `${label} is required` })
    .max(max * 2)
    .transform(stripMarkup)
    .pipe(z.string().min(1, `${label} is required`).max(max));
export const optionalText = (max: number) =>
  z
    .union([z.string(), z.null()])
    .optional()
    .transform((v) => (typeof v === 'string' ? stripMarkup(v).slice(0, max) : v === null ? '' : undefined));

export const objectId = z.string().refine((v) => Types.ObjectId.isValid(v), 'Invalid identifier');
export const optionalObjectId = z
  .union([objectId, z.literal(''), z.null()])
  .optional()
  .transform((v) => (v === '' ? null : v));

export const isoDate = z
  .union([z.string(), z.null()])
  .optional()
  .transform((v, ctx) => {
    if (v === undefined) return undefined;
    if (v === null || v === '') return null;
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Invalid date' });
      return z.NEVER;
    }
    return d;
  });

export function normaliseKey(...parts: Array<string | undefined | null>): string {
  return parts
    .map((p) => (p ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim())
    .join('|');
}
