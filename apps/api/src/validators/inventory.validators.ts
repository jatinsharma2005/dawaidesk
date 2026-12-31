import { z } from 'zod';
import { AVAILABILITY, DOSAGE_FORMS } from '../models/InventoryItem';
import { optionalText, requiredText } from '../utils/sanitize';

const money = z.union([z.number().nonnegative().max(10_000_000), z.null()]).optional();

export const inventoryCreateSchema = z.object({
  name: requiredText(160, 'Medicine name'),
  brandName: optionalText(160),
  genericName: optionalText(300),
  manufacturer: requiredText(160, 'Manufacturer'),
  category: optionalText(80),
  packSize: requiredText(80, 'Pack size'),
  strength: optionalText(80),
  dosageForm: z.enum(DOSAGE_FORMS).default('Tablet'),
  availability: z.enum(AVAILABILITY, { errorMap: () => ({ message: 'Choose an availability status' }) }),
  publicDescription: optionalText(500),
  isPublished: z.boolean().default(true),
  hospitalDisclosure: z.object({ ptr: money, ptc: money }).optional(),
  internal: z
    .object({
      purchaseCost: money,
      supplier: optionalText(160),
      notes: optionalText(1000),
    })
    .optional(),
});

export const inventoryUpdateSchema = inventoryCreateSchema.partial().extend({
  dosageForm: z.enum(DOSAGE_FORMS).optional(),
  isPublished: z.boolean().optional(),
});

const booleanQuery = z.enum(['true', 'false']).optional();

export const publicInventoryQuery = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().trim().max(80).optional(),
  availability: z.enum(AVAILABILITY).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  sort: z.enum(['name', '-updatedAt']).default('name'),
});

export const adminInventoryQuery = publicInventoryQuery.extend({
  manufacturer: z.string().trim().max(160).optional(),
  published: booleanQuery,
  sort: z.enum(['name', '-name', '-updatedAt', 'updatedAt', 'manufacturer']).default('name'),
});

export const importConfirmSchema = z.object({
  rows: z
    .array(z.object({ rowNumber: z.number().int().min(1), data: z.record(z.unknown()) }))
    .min(1, 'There are no rows to import')
    .max(5000, 'A maximum of 5,000 rows can be imported at once'),
  onExisting: z.enum(['skip', 'update']).default('skip'),
});
