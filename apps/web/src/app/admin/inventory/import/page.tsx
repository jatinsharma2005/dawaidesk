'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Download, Upload } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select } from '@/components/ui/input';
import { ApiClientError, api } from '@/services/api';
import type { ImportConfirmResult, ImportPreviewDto } from '@/types/api';

const FIELD_LABELS: Array<{ key: string; label: string; required?: boolean }> = [
  { key: 'name', label: 'Medicine Name', required: true },
  { key: 'manufacturer', label: 'Manufacturer', required: true },
  { key: 'packSize', label: 'Pack Size', required: true },
  { key: 'availability', label: 'Availability Status', required: true },
  { key: 'brandName', label: 'Brand Name' },
  { key: 'genericName', label: 'Generic Name' },
  { key: 'category', label: 'Category' },
  { key: 'strength', label: 'Strength' },
  { key: 'dosageForm', label: 'Dosage Form' },
  { key: 'publicDescription', label: 'Public Description' },
  { key: 'isPublished', label: 'Published (Yes/No)' },
  { key: 'ptr', label: 'PTR (Hospital)' },
  { key: 'ptc', label: 'PTC (Hospital)' },
];

const SAMPLE_CSV = [
  'Medicine Name,Brand Name,Generic Name,Manufacturer,Category,Pack Size,Strength,Dosage Form,Availability,Published',
  'Paracetamol 500 mg,Calpol 500,Paracetamol IP 500 mg,GlaxoSmithKline Pharmaceuticals Ltd.,Analgesic & Antipyretic,Strip of 15 tablets,500 mg,Tablet,In Stock,Yes',
  'Omeprazole 20 mg,Omez 20,Omeprazole IP 20 mg,Dr. Reddy’s Laboratories Ltd.,Gastrointestinal,Strip of 20 capsules,20 mg,Capsule,Limited Availability,Yes',
  'Montelukast & Levocetirizine,Montair-LC,Montelukast 10 mg + Levocetirizine 5 mg,Cipla Ltd.,Respiratory,Strip of 10 tablets,10 mg/5 mg,Tablet,Out of Stock,Yes',
].join('\n');

function downloadCsv(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function AdminInventoryImportPage() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportPreviewDto | null>(null);
  const [mapping, setMapping] = useState<Record<string, string | null>>({});
  const [onExisting, setOnExisting] = useState<'skip' | 'update'>('skip');
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<ImportConfirmResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function runPreview(targetFile: File, customMapping?: Record<string, string | null>) {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const data = await api.previewImport(targetFile, customMapping);
      setPreview(data);
      setMapping(data.mapping);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Could not parse the uploaded file.');
    } finally {
      setLoading(false);
    }
  }

  function handleFileSelect(selected: File | undefined) {
    if (!selected) return;
    setFile(selected);
    void runPreview(selected);
  }

  function handleMappingChange(field: string, header: string) {
    const next = { ...mapping, [field]: header || null };
    setMapping(next);
    if (file) void runPreview(file, next);
  }

  async function handleConfirm() {
    if (!preview) return;
    const importable = preview.rows.filter(
      (r) => r.status === 'valid' || (r.status === 'existing' && onExisting === 'update'),
    );
    if (importable.length === 0) {
      setError('There are no valid rows eligible to import.');
      return;
    }

    setImporting(true);
    setError(null);
    try {
      const res = await api.confirmImport({
        rows: importable.map((r) => ({ rowNumber: r.rowNumber, data: r.data })),
        onExisting,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Import failed.');
    } finally {
      setImporting(false);
    }
  }

  function downloadErrorReport() {
    if (!preview) return;
    const bad = preview.rows.filter((r) => r.status === 'invalid' || r.status === 'duplicate_in_file');
    const lines = [
      'Row,Medicine Name,Status,Errors',
      ...bad.map((r) => {
        const name = String(r.data.name ?? '').replace(/"/g, '""');
        const errs = r.errors.map((e) => `${e.field}: ${e.message}`).join('; ').replace(/"/g, '""');
        return `${r.rowNumber},"${name}",${r.status},"${errs}"`;
      }),
    ];
    downloadCsv('dawaidesk-import-errors.csv', lines.join('\n'));
  }

  const invalidRowsCount = (preview?.counts.invalid ?? 0) + (preview?.counts.duplicateInFile ?? 0);
  const readyCount = (preview?.counts.valid ?? 0) + (onExisting === 'update' ? preview?.counts.existing ?? 0 : 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link href="/admin/inventory" className="inline-flex items-center gap-1 text-xs text-ink-muted hover:text-ink">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Inventory
          </Link>
          <h1 className="heading-editorial mt-2 text-2xl font-normal sm:text-3xl">Bulk Inventory Import</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Upload a CSV or Excel (.xlsx) stock sheet. Every row is validated before anything is saved; invalid rows are never imported silently.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => downloadCsv('dawaidesk-sample-inventory.csv', SAMPLE_CSV)}>
          <Download className="h-3.5 w-3.5" />
          Download sample CSV
        </Button>
      </div>

      {error ? <Alert tone="danger">{error}</Alert> : null}

      {result ? (
        <Alert tone="ok" title="Import complete">
          <p>
            Added <strong>{result.created}</strong> new medicine(s), updated <strong>{result.updated}</strong>, skipped{' '}
            <strong>{result.skipped}</strong>, rejected <strong>{result.rejectedCount}</strong>.
          </p>
          <div className="mt-3 flex gap-2">
            <Button asChild size="sm">
              <Link href="/admin/inventory">View inventory</Link>
            </Button>
          </div>
        </Alert>
      ) : null}

      {/* Step 1: Upload */}
      <Card>
        <CardHeader>
          <CardTitle>1. Select stock file</CardTitle>
          <CardDescription>Accepted formats: .csv or .xlsx (up to 2 MB, max 5,000 rows).</CardDescription>
        </CardHeader>
        <CardContent>
          <label className="flex cursor-pointer flex-col items-center justify-center rounded border border-dashed border-line-strong bg-canvas px-6 py-8 text-center hover:bg-subtle/60">
            <Upload className="h-6 w-6 text-ink-muted" aria-hidden="true" />
            <span className="mt-2 text-sm font-medium text-ink">
              {file ? file.name : 'Choose a CSV or Excel (.xlsx) file'}
            </span>
            <span className="mt-1 text-xs text-ink-muted">
              {loading ? 'Analysing spreadsheet…' : 'Required columns: Medicine Name, Manufacturer, Pack Size, Availability'}
            </span>
            <input
              type="file"
              accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="sr-only"
              onChange={(e) => handleFileSelect(e.target.files?.[0])}
            />
          </label>
        </CardContent>
      </Card>

      {/* Step 2: Column Mapping */}
      {preview ? (
        <>
          <Card>
            <CardHeader>
              <CardTitle>2. Review column mapping</CardTitle>
              <CardDescription>
                Detected {preview.headers.length} columns. Adjust any field mapping below to re-validate immediately.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {preview.missingRequired.length > 0 ? (
                <Alert tone="danger">
                  Required column(s) not mapped: <strong>{preview.missingRequired.join(', ')}</strong>. Map them below before importing.
                </Alert>
              ) : null}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {FIELD_LABELS.map((f) => (
                  <div key={f.key} className="space-y-1">
                    <label htmlFor={`map-${f.key}`} className="text-xs font-medium text-ink">
                      {f.label}
                      {f.required ? <span className="ml-0.5 text-status-danger">*</span> : null}
                    </label>
                    <Select
                      id={`map-${f.key}`}
                      value={mapping[f.key] ?? ''}
                      onChange={(e) => handleMappingChange(f.key, e.target.value)}
                    >
                      <option value="">— Not mapped —</option>
                      {preview.headers.map((h) => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </Select>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Step 3: Validation Preview & Confirm */}
          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-3 sm:flex-row">
              <div>
                <CardTitle>3. Validation preview</CardTitle>
                <CardDescription>
                  {preview.counts.total} total rows · {preview.counts.valid} new valid · {preview.counts.existing} existing ·{' '}
                  {preview.counts.duplicateInFile} duplicate in file · {preview.counts.invalid} invalid
                </CardDescription>
              </div>
              {invalidRowsCount > 0 ? (
                <Button variant="secondary" size="sm" onClick={downloadErrorReport}>
                  <Download className="h-3.5 w-3.5" />
                  Download error report ({invalidRowsCount})
                </Button>
              ) : null}
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded border border-line bg-canvas p-3 text-sm">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs font-medium text-ink">When a medicine already exists:</span>
                  <label className="flex items-center gap-1.5 text-xs text-ink-secondary">
                    <input type="radio" name="onExisting" checked={onExisting === 'skip'} onChange={() => setOnExisting('skip')} />
                    Skip existing ({preview.counts.existing})
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-ink-secondary">
                    <input type="radio" name="onExisting" checked={onExisting === 'update'} onChange={() => setOnExisting('update')} />
                    Update existing ({preview.counts.existing})
                  </label>
                </div>
                <Button
                  disabled={importing || readyCount === 0 || preview.missingRequired.length > 0}
                  onClick={() => void handleConfirm()}
                >
                  {importing ? 'Importing…' : `Confirm import (${readyCount} row${readyCount === 1 ? '' : 's'})`}
                </Button>
              </div>

              <div className="max-h-[420px] overflow-auto rounded border border-line">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 border-b border-line bg-subtle text-ink-muted">
                    <tr>
                      <th className="px-3 py-2 font-medium">Row</th>
                      <th className="px-3 py-2 font-medium">Status</th>
                      <th className="px-3 py-2 font-medium">Medicine</th>
                      <th className="px-3 py-2 font-medium">Manufacturer</th>
                      <th className="px-3 py-2 font-medium">Pack</th>
                      <th className="px-3 py-2 font-medium">Availability</th>
                      <th className="px-3 py-2 font-medium">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line bg-surface">
                    {preview.rows.slice(0, 200).map((r) => (
                      <tr key={r.rowNumber}>
                        <td className="px-3 py-2 font-mono text-ink-muted">{r.rowNumber}</td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          {r.status === 'valid' ? <Badge tone="ok">Valid</Badge> : null}
                          {r.status === 'existing' ? <Badge tone="neutral">Existing</Badge> : null}
                          {r.status === 'duplicate_in_file' ? <Badge tone="warn">Duplicate</Badge> : null}
                          {r.status === 'invalid' ? <Badge tone="danger">Invalid</Badge> : null}
                        </td>
                        <td className="px-3 py-2 font-medium text-ink">{String(r.data.name ?? '—')}</td>
                        <td className="px-3 py-2 text-ink-secondary">{String(r.data.manufacturer ?? '—')}</td>
                        <td className="px-3 py-2 text-ink-secondary">{String(r.data.packSize ?? '—')}</td>
                        <td className="px-3 py-2 text-ink-secondary">{String(r.data.availability ?? '—')}</td>
                        <td className="px-3 py-2 text-status-danger">
                          {r.errors.map((e) => e.message).join('; ') || (r.status === 'existing' ? 'Matches an existing item' : '')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {preview.rows.length > 200 ? (
                <p className="text-xs text-ink-muted">Showing first 200 of {preview.rows.length} rows in preview.</p>
              ) : null}
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}
