import Papa from 'papaparse';
import readXlsxFile from 'read-excel-file/node';
import { AVAILABILITY, DOSAGE_FORMS, computeDedupeKey } from '../models/InventoryItem';
import { inventoryCreateSchema } from '../validators/inventory.validators';
import { ApiError } from '../utils/ApiError';

export const MAX_IMPORT_ROWS = 5000;

export const IMPORT_FIELDS = [
  'name',
  'brandName',
  'genericName',
  'manufacturer',
  'category',
  'packSize',
  'strength',
  'dosageForm',
  'availability',
  'publicDescription',
  'isPublished',
  'ptr',
  'ptc',
] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number];

export const REQUIRED_IMPORT_FIELDS: ImportField[] = ['name', 'manufacturer', 'packSize', 'availability'];

/** Accepted header spellings, compared after lower-casing and removing non-alphanumerics. */
const HEADER_ALIASES: Record<ImportField, string[]> = {
  name: ['name', 'medicinename', 'medicine', 'productname', 'product', 'itemname', 'item'],
  brandName: ['brand', 'brandname'],
  genericName: ['generic', 'genericname', 'composition', 'salt', 'saltcomposition'],
  manufacturer: ['manufacturer', 'company', 'mfr', 'manufacturedby', 'marketedby', 'manufacturername'],
  category: ['category', 'therapeuticcategory', 'group'],
  packSize: ['packsize', 'pack', 'packing', 'pack_size', 'unitsize'],
  strength: ['strength', 'dose', 'potency'],
  dosageForm: ['dosageform', 'form', 'dosage', 'formulation'],
  availability: ['availability', 'availabilitystatus', 'status', 'stock', 'stockstatus'],
  publicDescription: ['description', 'publicdescription', 'notes'],
  isPublished: ['published', 'ispublished', 'publish', 'visible'],
  ptr: ['ptr', 'pricetoretailer'],
  ptc: ['ptc', 'pricetoconsumer'],
};

const normHeader = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, '');

export type ColumnMapping = Record<ImportField, string | null>;

export function detectMapping(headers: string[]): { mapping: ColumnMapping; unmapped: string[]; missingRequired: ImportField[] } {
  const mapping = Object.fromEntries(IMPORT_FIELDS.map((f) => [f, null])) as ColumnMapping;
  const used = new Set<string>();
  for (const field of IMPORT_FIELDS) {
    const match = headers.find((h) => !used.has(h) && HEADER_ALIASES[field].includes(normHeader(h)));
    if (match) {
      mapping[field] = match;
      used.add(match);
    }
  }
  return {
    mapping,
    unmapped: headers.filter((h) => !used.has(h) && h.trim() !== ''),
    missingRequired: REQUIRED_IMPORT_FIELDS.filter((f) => !mapping[f]),
  };
}

export async function parseSpreadsheet(buffer: Buffer, detectedType: 'xlsx' | 'csv'): Promise<{ headers: string[]; rows: Record<string, string>[] }> {
  if (detectedType === 'xlsx') {
    let table: unknown[][];
    try {
      table = (await readXlsxFile(buffer)) as unknown[][];
    } catch {
      throw ApiError.badRequest('The Excel file could not be read. Save it as .xlsx or .csv and try again.');
    }
    const [headerRow, ...body] = table;
    if (!headerRow) throw ApiError.badRequest('The spreadsheet is empty.');
    const headers = headerRow.map((h) => String(h ?? '').trim());
    const rows = body
      .filter((r) => r.some((c) => c !== null && String(c).trim() !== ''))
      .map((r) => Object.fromEntries(headers.map((h, i) => [h, cellToString(r[i])])));
    return { headers, rows };
  }

  if (buffer.includes(0)) throw ApiError.badRequest('This does not look like a text CSV file.');
  const textContent = buffer.toString('utf8').replace(/^\uFEFF/, '');
  const parsed = Papa.parse<Record<string, string>>(textContent, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
  });
  if (!parsed.meta.fields?.length) throw ApiError.badRequest('The CSV file has no header row.');
  return { headers: parsed.meta.fields, rows: parsed.data };
}

function cellToString(cell: unknown): string {
  if (cell === null || cell === undefined) return '';
  if (cell instanceof Date) return cell.toISOString().slice(0, 10);
  return String(cell).trim();
}

export function applyMapping(row: Record<string, string>, mapping: ColumnMapping): Record<string, string> {
  const out: Record<string, string> = {};
  for (const field of IMPORT_FIELDS) {
    const header = mapping[field];
    if (header) out[field] = (row[header] ?? '').toString().trim();
  }
  return out;
}

const AVAILABILITY_ALIASES: Record<string, (typeof AVAILABILITY)[number]> = {
  instock: 'in_stock',
  in_stock: 'in_stock',
  available: 'in_stock',
  yes: 'in_stock',
  limited: 'limited',
  limitedavailability: 'limited',
  low: 'limited',
  lowstock: 'limited',
  outofstock: 'out_of_stock',
  out_of_stock: 'out_of_stock',
  unavailable: 'out_of_stock',
  notavailable: 'out_of_stock',
  no: 'out_of_stock',
};

const DOSAGE_ALIASES: Record<string, string> = {
  tab: 'Tablet',
  tabs: 'Tablet',
  tablets: 'Tablet',
  cap: 'Capsule',
  caps: 'Capsule',
  capsules: 'Capsule',
  inj: 'Injection',
  syp: 'Syrup',
  susp: 'Suspension',
  oint: 'Ointment',
};

/**
 * Converts a mapped record of strings into the typed inventory payload and
 * validates it. Used by both preview and confirm so the server re-validates
 * whatever the browser sends back.
 */
export function normaliseRecord(record: Record<string, unknown>) {
  const errors: { field: string; message: string }[] = [];
  const str = (k: ImportField) => (record[k] === undefined || record[k] === null ? '' : String(record[k]).trim());

  let availability: string | undefined;
  const rawAvail = str('availability');
  if (rawAvail) {
    const key = rawAvail.toLowerCase().replace(/[^a-z_]/g, '');
    availability = AVAILABILITY_ALIASES[key];
    if (!availability) errors.push({ field: 'availability', message: `"${rawAvail}" is not a recognised status (use In Stock, Limited or Out of Stock)` });
  }

  let dosageForm: string | undefined;
  const rawForm = str('dosageForm');
  if (rawForm) {
    const lower = rawForm.toLowerCase();
    dosageForm = DOSAGE_FORMS.find((f) => f.toLowerCase() === lower) ?? DOSAGE_ALIASES[lower];
    if (!dosageForm) errors.push({ field: 'dosageForm', message: `"${rawForm}" is not a recognised dosage form` });
  }

  let isPublished = true;
  const rawPub = str('isPublished').toLowerCase();
  if (rawPub) {
    if (['yes', 'y', 'true', '1', 'published'].includes(rawPub)) isPublished = true;
    else if (['no', 'n', 'false', '0', 'unpublished', 'hidden'].includes(rawPub)) isPublished = false;
    else errors.push({ field: 'isPublished', message: `"${rawPub}" should be Yes or No` });
  }

  const money = (k: 'ptr' | 'ptc') => {
    const raw = str(k).replace(/[₹,\s]/g, '');
    if (!raw) return null;
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0) {
      errors.push({ field: k, message: `"${str(k)}" is not a valid amount` });
      return null;
    }
    return n;
  };

  const candidate = {
    name: str('name'),
    brandName: str('brandName'),
    genericName: str('genericName'),
    manufacturer: str('manufacturer'),
    category: str('category') || 'General',
    packSize: str('packSize'),
    strength: str('strength'),
    dosageForm: dosageForm ?? 'Tablet',
    availability,
    publicDescription: str('publicDescription'),
    isPublished,
    hospitalDisclosure: { ptr: money('ptr'), ptc: money('ptc') },
  };

  const parsed = inventoryCreateSchema.safeParse(candidate);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = String(issue.path[0] ?? '');
      if (!errors.some((e) => e.field === field)) errors.push({ field, message: issue.message });
    }
  }

  return {
    record: candidate,
    value: parsed.success && errors.length === 0 ? parsed.data : null,
    errors,
  };
}

export type PreviewStatus = 'valid' | 'invalid' | 'duplicate_in_file' | 'existing';

export interface PreviewRow {
  rowNumber: number;
  data: Record<string, unknown>;
  status: PreviewStatus;
  errors: { field: string; message: string }[];
}

export function buildPreview(
  rawRows: Record<string, string>[],
  mapping: ColumnMapping,
  existingKeys: Set<string>,
): PreviewRow[] {
  const seen = new Map<string, number>();
  return rawRows.map((raw, index) => {
    const rowNumber = index + 2; // header is row 1
    const mapped = applyMapping(raw, mapping);
    const { record, value, errors } = normaliseRecord(mapped);
    if (!value) return { rowNumber, data: record, status: 'invalid' as const, errors };
    const key = computeDedupeKey(value);
    if (seen.has(key)) {
      return {
        rowNumber,
        data: record,
        status: 'duplicate_in_file' as const,
        errors: [{ field: 'name', message: `Duplicate of row ${seen.get(key)} (same name, strength, pack size and manufacturer)` }],
      };
    }
    seen.set(key, rowNumber);
    return { rowNumber, data: record, status: existingKeys.has(key) ? ('existing' as const) : ('valid' as const), errors: [] };
  });
}
