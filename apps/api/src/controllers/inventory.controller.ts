import type { Request, Response } from 'express';
import type { FilterQuery, SortOrder } from 'mongoose';
import { InventoryItem, computeDedupeKey, type InventoryAttrs, type InventoryDoc } from '../models';
import { getQuery } from '../middleware/validate';
import { sniffMimeType } from '../middleware/upload';
import { diffFields, recordAudit } from '../services/audit.service';
import {
  IMPORT_FIELDS,
  MAX_IMPORT_ROWS,
  buildPreview,
  detectMapping,
  normaliseRecord,
  parseSpreadsheet,
  type ColumnMapping,
} from '../services/import.service';
import { publicInventoryItem, publicPharmacy } from '../services/serializers';
import { getPublicPharmacy, touchInventoryTimestamp } from '../services/tenant.service';
import { ApiError } from '../utils/ApiError';
import { buildPaginationMeta, sendPaginated, sendSuccess } from '../utils/response';
import { escapeRegex } from '../utils/sanitize';
import type { adminInventoryQuery, publicInventoryQuery } from '../validators/inventory.validators';

function serializeAdminItem(item: InventoryDoc) {
  return {
    id: String(item._id),
    name: item.name,
    brandName: item.brandName ?? '',
    genericName: item.genericName ?? '',
    manufacturer: item.manufacturer,
    category: item.category ?? '',
    packSize: item.packSize,
    strength: item.strength ?? '',
    dosageForm: item.dosageForm,
    availability: item.availability,
    publicDescription: item.publicDescription ?? '',
    isPublished: item.isPublished,
    hospitalDisclosure: item.hospitalDisclosure ?? { ptr: null, ptc: null },
    internal: item.internal ?? { purchaseCost: null, supplier: '', notes: '' },
    availabilityUpdatedAt: item.availabilityUpdatedAt,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

function buildSearchFilter(pharmacyId: unknown, q?: string, category?: string, manufacturer?: string, availability?: string) {
  const filter: FilterQuery<InventoryAttrs> = { pharmacy: pharmacyId };
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ name: rx }, { brandName: rx }, { genericName: rx }, { manufacturer: rx }, { category: rx }];
  }
  if (category) filter.category = category;
  if (manufacturer) filter.manufacturer = manufacturer;
  if (availability) filter.availability = availability;
  return filter;
}

function sortSpec(sort: string): Record<string, SortOrder> {
  if (sort === '-updatedAt') return { updatedAt: -1, name: 1 };
  if (sort === 'updatedAt') return { updatedAt: 1, name: 1 };
  if (sort === '-name') return { name: -1 };
  if (sort === 'manufacturer') return { manufacturer: 1, name: 1 };
  return { name: 1 };
}

/** Public read-only medicine directory. */
export async function listPublicInventory(req: Request, res: Response) {
  const pharmacy = await getPublicPharmacy();
  const query = getQuery<typeof publicInventoryQuery>(req);
  const filter = buildSearchFilter(pharmacy._id, query.q, query.category, undefined, query.availability);
  filter.isPublished = true;

  const disclosure = publicPharmacy(pharmacy).disclosure;
  const skip = (query.page - 1) * query.limit;

  const [items, total, categories] = await Promise.all([
    InventoryItem.find(filter).sort(sortSpec(query.sort)).skip(skip).limit(query.limit).lean(),
    InventoryItem.countDocuments(filter),
    InventoryItem.distinct('category', { pharmacy: pharmacy._id, isPublished: true }),
  ]);

  return sendPaginated(
    res,
    items.map((i) => publicInventoryItem(i, disclosure)),
    buildPaginationMeta(query.page, query.limit, total),
    {
      categories: (categories as string[]).filter(Boolean).sort((a, b) => a.localeCompare(b)),
      inventoryLastUpdatedAt: pharmacy.inventoryLastUpdatedAt ?? null,
      disclosure,
    },
  );
}

export async function getPublicInventoryItem(req: Request, res: Response) {
  const pharmacy = await getPublicPharmacy();
  const item = await InventoryItem.findOne({ _id: req.params.id, pharmacy: pharmacy._id, isPublished: true }).lean();
  if (!item) throw ApiError.notFound('Medicine not found.');
  return sendSuccess(res, publicInventoryItem(item, publicPharmacy(pharmacy).disclosure));
}

export async function listAdminInventory(req: Request, res: Response) {
  const pid = req.user!.pharmacyId;
  const query = getQuery<typeof adminInventoryQuery>(req);
  const filter = buildSearchFilter(pid, query.q, query.category, query.manufacturer, query.availability);
  if (query.published === 'true') filter.isPublished = true;
  if (query.published === 'false') filter.isPublished = false;

  const skip = (query.page - 1) * query.limit;
  const [items, total, categories, manufacturers] = await Promise.all([
    InventoryItem.find(filter).sort(sortSpec(query.sort)).skip(skip).limit(query.limit),
    InventoryItem.countDocuments(filter),
    InventoryItem.distinct('category', { pharmacy: pid }),
    InventoryItem.distinct('manufacturer', { pharmacy: pid }),
  ]);

  return sendPaginated(res, items.map(serializeAdminItem), buildPaginationMeta(query.page, query.limit, total), {
    categories: (categories as string[]).filter(Boolean).sort((a, b) => a.localeCompare(b)),
    manufacturers: (manufacturers as string[]).filter(Boolean).sort((a, b) => a.localeCompare(b)),
  });
}

export async function getAdminInventoryItem(req: Request, res: Response) {
  const item = await InventoryItem.findOne({ _id: req.params.id, pharmacy: req.user!.pharmacyId });
  if (!item) throw ApiError.notFound('Medicine not found.');
  return sendSuccess(res, serializeAdminItem(item));
}

export async function createInventoryItem(req: Request, res: Response) {
  const pid = req.user!.pharmacyId;
  const created = await InventoryItem.create({
    ...req.body,
    pharmacy: pid,
    createdBy: req.user!.id,
    updatedBy: req.user!.id,
  });

  await touchInventoryTimestamp(pid);
  await recordAudit(req, {
    action: 'inventory.created',
    entity: 'inventory',
    entityId: String(created._id),
    summary: `Added medicine ${created.name}${created.strength ? ` ${created.strength}` : ''} (${created.packSize})`,
  });

  return sendSuccess(res, serializeAdminItem(created), 201);
}

export async function updateInventoryItem(req: Request, res: Response) {
  const pid = req.user!.pharmacyId;
  const item = await InventoryItem.findOne({ _id: req.params.id, pharmacy: pid });
  if (!item) throw ApiError.notFound('Medicine not found.');

  const body = req.body as Record<string, unknown>;
  const before = item.toObject() as unknown as Record<string, unknown>;
  const changes = diffFields(before, body);

  for (const [k, v] of Object.entries(body)) {
    if (v !== undefined) item.set(k, v);
  }
  item.set('updatedBy', req.user!.id);
  await item.save();
  await touchInventoryTimestamp(pid);

  if (changes.length) {
    const action = changes.length === 1 && changes[0] === 'isPublished'
      ? item.isPublished ? 'inventory.published' : 'inventory.unpublished'
      : 'inventory.updated';
    await recordAudit(req, {
      action,
      entity: 'inventory',
      entityId: String(item._id),
      summary: `Updated ${item.name} (${changes.join(', ')})`,
      changes,
    });
  }

  return sendSuccess(res, serializeAdminItem(item));
}

export async function deleteInventoryItem(req: Request, res: Response) {
  const pid = req.user!.pharmacyId;
  const item = await InventoryItem.findOneAndDelete({ _id: req.params.id, pharmacy: pid });
  if (!item) throw ApiError.notFound('Medicine not found.');

  await touchInventoryTimestamp(pid);
  await recordAudit(req, {
    action: 'inventory.deleted',
    entity: 'inventory',
    entityId: String(item._id),
    summary: `Deleted medicine ${item.name} (${item.packSize})`,
  });

  return sendSuccess(res, { deleted: true, id: String(item._id) });
}

export async function previewImport(req: Request, res: Response) {
  const file = req.file;
  if (!file) throw ApiError.badRequest('Choose a CSV or Excel (.xlsx) file to preview.');

  const sniffed = sniffMimeType(file.buffer);
  const ext = file.originalname.toLowerCase().split('.').pop();
  const isXlsx = sniffed === 'application/zip' && ext === 'xlsx';
  const isCsv = ext === 'csv' || ext === 'txt' || (!sniffed && file.mimetype.includes('csv'));

  if (!isXlsx && !isCsv) {
    throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Upload a .csv or .xlsx file.');
  }

  const { headers, rows } = await parseSpreadsheet(file.buffer, isXlsx ? 'xlsx' : 'csv');
  if (rows.length === 0) throw ApiError.badRequest('The file contains no data rows.');
  if (rows.length > MAX_IMPORT_ROWS) {
    throw ApiError.badRequest(`The file has ${rows.length} rows; the maximum per import is ${MAX_IMPORT_ROWS}.`);
  }

  let customMapping: Partial<ColumnMapping> | null = null;
  if (typeof req.body?.mapping === 'string' && req.body.mapping.trim()) {
    try {
      customMapping = JSON.parse(req.body.mapping) as Partial<ColumnMapping>;
    } catch {
      throw ApiError.badRequest('Invalid column mapping JSON.');
    }
  }

  const detected = detectMapping(headers);
  const mapping: ColumnMapping = { ...detected.mapping };
  if (customMapping) {
    for (const field of IMPORT_FIELDS) {
      if (field in customMapping) {
        const header = customMapping[field];
        mapping[field] = header && headers.includes(header) ? header : null;
      }
    }
  }

  const existingDocs = await InventoryItem.find({ pharmacy: req.user!.pharmacyId }).select('dedupeKey').lean();
  const existingKeys = new Set(existingDocs.map((d) => d.dedupeKey));
  const previewRows = buildPreview(rows, mapping, existingKeys);

  const counts = {
    total: previewRows.length,
    valid: previewRows.filter((r) => r.status === 'valid').length,
    existing: previewRows.filter((r) => r.status === 'existing').length,
    duplicateInFile: previewRows.filter((r) => r.status === 'duplicate_in_file').length,
    invalid: previewRows.filter((r) => r.status === 'invalid').length,
  };

  return sendSuccess(res, {
    fileName: file.originalname,
    headers,
    mapping,
    unmappedHeaders: detected.unmapped,
    missingRequired: ['name', 'manufacturer', 'packSize', 'availability'].filter((f) => !mapping[f as keyof ColumnMapping]),
    counts,
    rows: previewRows,
  });
}

export async function confirmImport(req: Request, res: Response) {
  const pid = req.user!.pharmacyId;
  const { rows, onExisting } = req.body as {
    rows: Array<{ rowNumber: number; data: Record<string, unknown> }>;
    onExisting: 'skip' | 'update';
  };

  const existingDocs = await InventoryItem.find({ pharmacy: pid }).select('_id dedupeKey').lean();
  const existingMap = new Map(existingDocs.map((d) => [d.dedupeKey, d._id]));

  const seenInBatch = new Set<string>();
  const createdIds: string[] = [];
  let updated = 0;
  let skipped = 0;
  const rejected: Array<{ rowNumber: number; name: string; errors: { field: string; message: string }[] }> = [];

  for (const row of rows) {
    const { record, value, errors } = normaliseRecord(row.data);
    if (!value) {
      rejected.push({ rowNumber: row.rowNumber, name: String(record.name ?? ''), errors });
      continue;
    }

    const dedupeKey = computeDedupeKey(value);
    if (seenInBatch.has(dedupeKey)) {
      rejected.push({
        rowNumber: row.rowNumber,
        name: value.name,
        errors: [{ field: 'name', message: 'Duplicate entry in this import batch' }],
      });
      continue;
    }
    seenInBatch.add(dedupeKey);

    const existingId = existingMap.get(dedupeKey);
    if (existingId) {
      if (onExisting === 'update') {
        await InventoryItem.updateOne(
          { _id: existingId, pharmacy: pid },
          {
            $set: {
              ...value,
              availabilityUpdatedAt: new Date(),
              updatedBy: req.user!.id,
            },
          },
        );
        updated += 1;
      } else {
        skipped += 1;
      }
      continue;
    }

    const doc = await InventoryItem.create({
      ...value,
      pharmacy: pid,
      createdBy: req.user!.id,
      updatedBy: req.user!.id,
    });
    createdIds.push(String(doc._id));
    existingMap.set(dedupeKey, doc._id);
  }

  if (createdIds.length > 0 || updated > 0) {
    await touchInventoryTimestamp(pid);
  }

  await recordAudit(req, {
    action: 'inventory.bulk_imported',
    entity: 'inventory',
    summary: `Bulk import: ${createdIds.length} added, ${updated} updated, ${skipped} skipped, ${rejected.length} invalid`,
  });

  return sendSuccess(res, {
    created: createdIds.length,
    updated,
    skipped,
    rejectedCount: rejected.length,
    rejected,
  });
}
