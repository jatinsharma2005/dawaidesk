'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { FileSpreadsheet, Plus, Search, Trash2 } from 'lucide-react';
import { Alert, EmptyState } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/input';
import { AvailabilityBadge } from '@/components/ui/status-badges';
import { useAuth } from '@/hooks/useAuth';
import { DOSAGE_FORMS, formatDateTime } from '@/lib/utils';
import { ApiClientError, api } from '@/services/api';
import type { AdminInventoryItem, Availability, PaginationMeta } from '@/types/api';

interface ItemFormState {
  name: string;
  brandName: string;
  genericName: string;
  manufacturer: string;
  category: string;
  packSize: string;
  strength: string;
  dosageForm: string;
  availability: Availability;
  publicDescription: string;
  isPublished: boolean;
  ptr: string;
  ptc: string;
  purchaseCost: string;
  supplier: string;
  internalNotes: string;
}

const EMPTY_FORM: ItemFormState = {
  name: '',
  brandName: '',
  genericName: '',
  manufacturer: '',
  category: 'General',
  packSize: '',
  strength: '',
  dosageForm: 'Tablet',
  availability: 'in_stock',
  publicDescription: '',
  isPublished: true,
  ptr: '',
  ptc: '',
  purchaseCost: '',
  supplier: '',
  internalNotes: '',
};

const toNum = (s: string) => (s.trim() === '' ? null : Number(s));

export default function AdminInventoryPage() {
  const { can } = useAuth();
  const canEdit = can('inventory:write');

  const [items, setItems] = useState<AdminInventoryItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({ page: 1, limit: 25, total: 0, totalPages: 1 });
  const [categories, setCategories] = useState<string[]>([]);
  const [manufacturers, setManufacturers] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'danger'; message: string } | null>(null);

  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [manufacturer, setManufacturer] = useState('');
  const [availability, setAvailability] = useState('');
  const [published, setPublished] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ItemFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.listAdminInventory({
        q: q || undefined,
        category: category || undefined,
        manufacturer: manufacturer || undefined,
        availability: availability || undefined,
        published: published || undefined,
        page,
        limit: 25,
        sort: 'name',
      });
      setItems(res.data);
      if (res.meta) {
        setMeta({ page: res.meta.page, limit: res.meta.limit, total: res.meta.total, totalPages: res.meta.totalPages });
        setCategories(res.meta.categories ?? []);
        setManufacturers(res.meta.manufacturers ?? []);
      }
    } catch {
      setFeedback({ tone: 'danger', message: 'Could not load medicine inventory.' });
    } finally {
      setLoading(false);
    }
  }, [q, category, manufacturer, availability, published, page]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 200);
    return () => clearTimeout(t);
  }, [load]);

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEdit(item: AdminInventoryItem) {
    setEditingId(item.id);
    setForm({
      name: item.name,
      brandName: item.brandName,
      genericName: item.genericName,
      manufacturer: item.manufacturer,
      category: item.category,
      packSize: item.packSize,
      strength: item.strength,
      dosageForm: item.dosageForm,
      availability: item.availability,
      publicDescription: item.publicDescription,
      isPublished: item.isPublished,
      ptr: item.hospitalDisclosure?.ptr !== null && item.hospitalDisclosure?.ptr !== undefined ? String(item.hospitalDisclosure.ptr) : '',
      ptc: item.hospitalDisclosure?.ptc !== null && item.hospitalDisclosure?.ptc !== undefined ? String(item.hospitalDisclosure.ptc) : '',
      purchaseCost: item.internal?.purchaseCost !== null && item.internal?.purchaseCost !== undefined ? String(item.internal.purchaseCost) : '',
      supplier: item.internal?.supplier ?? '',
      internalNotes: item.internal?.notes ?? '',
    });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    const payload = {
      name: form.name,
      brandName: form.brandName,
      genericName: form.genericName,
      manufacturer: form.manufacturer,
      category: form.category || 'General',
      packSize: form.packSize,
      strength: form.strength,
      dosageForm: form.dosageForm,
      availability: form.availability,
      publicDescription: form.publicDescription,
      isPublished: form.isPublished,
      hospitalDisclosure: { ptr: toNum(form.ptr), ptc: toNum(form.ptc) },
      internal: { purchaseCost: toNum(form.purchaseCost), supplier: form.supplier, notes: form.internalNotes },
    };
    try {
      if (editingId) {
        await api.updateInventoryItem(editingId, payload);
        setFeedback({ tone: 'ok', message: `Updated ${form.name}.` });
      } else {
        await api.createInventoryItem(payload);
        setFeedback({ tone: 'ok', message: `Added ${form.name} to inventory.` });
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setFeedback({ tone: 'danger', message: err instanceof ApiClientError ? err.message : 'Failed to save medicine.' });
    } finally {
      setSaving(false);
    }
  }

  async function quickStatus(item: AdminInventoryItem, nextStatus: Availability) {
    try {
      await api.updateInventoryItem(item.id, { availability: nextStatus });
      setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, availability: nextStatus } : x)));
    } catch (err) {
      setFeedback({ tone: 'danger', message: err instanceof ApiClientError ? err.message : 'Status update failed.' });
    }
  }

  async function quickPublish(item: AdminInventoryItem) {
    try {
      const updated = await api.updateInventoryItem(item.id, { isPublished: !item.isPublished });
      setItems((prev) => prev.map((x) => (x.id === item.id ? updated : x)));
    } catch (err) {
      setFeedback({ tone: 'danger', message: err instanceof ApiClientError ? err.message : 'Publish update failed.' });
    }
  }

  async function handleDelete(item: AdminInventoryItem) {
    if (!window.confirm(`Delete "${item.name}" (${item.packSize}) from inventory?`)) return;
    try {
      await api.deleteInventoryItem(item.id);
      setFeedback({ tone: 'ok', message: `Deleted ${item.name}.` });
      await load();
    } catch (err) {
      setFeedback({ tone: 'danger', message: err instanceof ApiClientError ? err.message : 'Delete failed.' });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Stock Directory</p>
          <h1 className="heading-editorial mt-1 text-2xl font-normal sm:text-3xl">Medicine Inventory</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Published medicines appear automatically on the public stock directory. Purchase cost and supplier fields are always private.
          </p>
        </div>
        {canEdit ? (
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="secondary">
              <Link href="/admin/inventory/import">
                <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
                Bulk import
              </Link>
            </Button>
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add medicine
            </Button>
          </div>
        ) : null}
      </div>

      {feedback ? <Alert tone={feedback.tone}>{feedback.message}</Alert> : null}

      {/* Filters */}
      <div className="rounded border border-line bg-surface p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative lg:col-span-4">
            <label htmlFor="admin-inv-q" className="sr-only">Search medicines</label>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <Input
              id="admin-inv-q"
              type="search"
              placeholder="Search name, brand, generic..."
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              className="pl-9"
            />
          </div>
          <div className="lg:col-span-2">
            <Select aria-label="Filter by category" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}>
              <option value="">All categories</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
          </div>
          <div className="lg:col-span-2">
            <Select aria-label="Filter by manufacturer" value={manufacturer} onChange={(e) => { setManufacturer(e.target.value); setPage(1); }}>
              <option value="">All manufacturers</option>
              {manufacturers.map((m) => <option key={m} value={m}>{m}</option>)}
            </Select>
          </div>
          <div className="lg:col-span-2">
            <Select aria-label="Filter by availability" value={availability} onChange={(e) => { setAvailability(e.target.value); setPage(1); }}>
              <option value="">All statuses</option>
              <option value="in_stock">In Stock</option>
              <option value="limited">Limited Availability</option>
              <option value="out_of_stock">Out of Stock</option>
            </Select>
          </div>
          <div className="lg:col-span-2">
            <Select aria-label="Filter by visibility" value={published} onChange={(e) => { setPublished(e.target.value); setPage(1); }}>
              <option value="">All visibility</option>
              <option value="true">Published</option>
              <option value="false">Unpublished</option>
            </Select>
          </div>
        </div>
        <p className="mt-3 text-xs text-ink-muted">
          {loading ? 'Loading…' : `${meta.total} medicine record(s) found`}
        </p>
      </div>

      {items.length === 0 && !loading ? (
        <EmptyState
          title="No medicines found"
          description="Add a medicine manually, upload a CSV/Excel file via Bulk Import, or clear active filters."
          action={canEdit ? <Button onClick={openCreate}>Add medicine</Button> : undefined}
        />
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded border border-line bg-surface md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-subtle/60 text-xs uppercase tracking-[0.06em] text-ink-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Medicine</th>
                  <th className="px-4 py-3 font-medium">Manufacturer</th>
                  <th className="px-4 py-3 font-medium">Pack</th>
                  <th className="px-4 py-3 font-medium">Availability</th>
                  <th className="px-4 py-3 font-medium">Visibility</th>
                  <th className="px-4 py-3 font-medium">Updated</th>
                  {canEdit ? <th className="px-4 py-3 text-right font-medium">Actions</th> : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-canvas/60">
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink">{item.name}</p>
                      <p className="text-xs text-ink-muted">
                        {[item.brandName, item.category].filter(Boolean).join(' · ')}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-ink-secondary">{item.manufacturer}</td>
                    <td className="px-4 py-3 text-ink-secondary">{item.packSize}</td>
                    <td className="px-4 py-3">
                      {canEdit ? (
                        <select
                          aria-label={`Availability for ${item.name}`}
                          value={item.availability}
                          onChange={(e) => void quickStatus(item, e.target.value as Availability)}
                          className="h-8 rounded border border-line-strong bg-surface px-2 text-xs text-ink"
                        >
                          <option value="in_stock">In Stock</option>
                          <option value="limited">Limited Availability</option>
                          <option value="out_of_stock">Out of Stock</option>
                        </select>
                      ) : (
                        <AvailabilityBadge status={item.availability} />
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {canEdit ? (
                        <button
                          type="button"
                          onClick={() => void quickPublish(item)}
                          className="text-left"
                          title="Click to toggle public visibility"
                        >
                          <Badge tone={item.isPublished ? 'ok' : 'neutral'}>
                            {item.isPublished ? 'Published' : 'Hidden'}
                          </Badge>
                        </button>
                      ) : (
                        <Badge tone={item.isPublished ? 'ok' : 'neutral'}>
                          {item.isPublished ? 'Published' : 'Hidden'}
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-muted whitespace-nowrap">
                      {formatDateTime(item.updatedAt)}
                    </td>
                    {canEdit ? (
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Button variant="secondary" size="sm" onClick={() => openEdit(item)}>
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Delete ${item.name}`}
                            onClick={() => void handleDelete(item)}
                          >
                            <Trash2 className="h-4 w-4 text-status-danger" />
                          </Button>
                        </div>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="grid gap-3 md:hidden">
            {items.map((item) => (
              <div key={item.id} className="rounded border border-line bg-surface p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium text-ink">{item.name}</p>
                    <p className="text-xs text-ink-muted">{item.manufacturer} · {item.packSize}</p>
                  </div>
                  <Badge tone={item.isPublished ? 'ok' : 'neutral'}>{item.isPublished ? 'Published' : 'Hidden'}</Badge>
                </div>
                {canEdit ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                    <select
                      aria-label={`Availability for ${item.name}`}
                      value={item.availability}
                      onChange={(e) => void quickStatus(item, e.target.value as Availability)}
                      className="h-8 rounded border border-line-strong bg-surface px-2 text-xs text-ink"
                    >
                      <option value="in_stock">In Stock</option>
                      <option value="limited">Limited Availability</option>
                      <option value="out_of_stock">Out of Stock</option>
                    </select>
                    <div className="flex gap-2">
                      <Button variant="secondary" size="sm" onClick={() => openEdit(item)}>Edit</Button>
                      <Button variant="ghost" size="sm" onClick={() => void handleDelete(item)} aria-label={`Delete ${item.name}`}>
                        <Trash2 className="h-4 w-4 text-status-danger" />
                      </Button>
                    </div>
                  </div>
                ) : (
                  <AvailabilityBadge status={item.availability} />
                )}
              </div>
            ))}
          </div>

          {meta.totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-line pt-4 text-xs text-ink-muted">
              <span>Page {meta.page} of {meta.totalPages}</span>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" disabled={meta.page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <Button variant="secondary" size="sm" disabled={meta.page >= meta.totalPages} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}

      {/* Add / Edit Medicine Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent
          title={editingId ? 'Edit medicine' : 'Add medicine'}
          description="Internal commercial fields at the bottom are never exposed on the public website."
          className="max-w-2xl"
        >
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="med-name" label="Medicine name" required>
                <Input id="med-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </Field>
              <Field id="med-brand" label="Brand name">
                <Input id="med-brand" value={form.brandName} onChange={(e) => setForm({ ...form, brandName: e.target.value })} />
              </Field>
              <Field id="med-generic" label="Generic name / composition" className="sm:col-span-2">
                <Input id="med-generic" value={form.genericName} onChange={(e) => setForm({ ...form, genericName: e.target.value })} />
              </Field>
              <Field id="med-mfr" label="Manufacturer" required>
                <Input id="med-mfr" value={form.manufacturer} onChange={(e) => setForm({ ...form, manufacturer: e.target.value })} required />
              </Field>
              <Field id="med-cat" label="Category">
                <Input id="med-cat" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
              </Field>
              <Field id="med-pack" label="Pack size" required>
                <Input id="med-pack" value={form.packSize} onChange={(e) => setForm({ ...form, packSize: e.target.value })} placeholder="Strip of 10 tablets" required />
              </Field>
              <Field id="med-strength" label="Strength">
                <Input id="med-strength" value={form.strength} onChange={(e) => setForm({ ...form, strength: e.target.value })} placeholder="500 mg" />
              </Field>
              <Field id="med-form" label="Dosage form">
                <Select id="med-form" value={form.dosageForm} onChange={(e) => setForm({ ...form, dosageForm: e.target.value })}>
                  {DOSAGE_FORMS.map((d) => <option key={d} value={d}>{d}</option>)}
                </Select>
              </Field>
              <Field id="med-avail" label="Availability status" required>
                <Select id="med-avail" value={form.availability} onChange={(e) => setForm({ ...form, availability: e.target.value as Availability })}>
                  <option value="in_stock">In Stock</option>
                  <option value="limited">Limited Availability</option>
                  <option value="out_of_stock">Out of Stock</option>
                </Select>
              </Field>
            </div>

            <Field id="med-desc" label="Public note (optional)" hint="Keep factual — avoid disease claims or medical advice.">
              <Textarea id="med-desc" rows={2} value={form.publicDescription} onChange={(e) => setForm({ ...form, publicDescription: e.target.value })} />
            </Field>

            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
                className="h-4 w-4 rounded border-line-strong"
              />
              Publish on public medicine inventory directory
            </label>

            {/* Optional Hospital Disclosure Fields */}
            <div className="rounded border border-line bg-canvas p-4 space-y-3">
              <p className="text-xs font-medium uppercase tracking-[0.08em] text-ink-muted">
                Hospital Pharmacy Disclosure Fields (only shown publicly if Hospital Mode is enabled in Settings)
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field id="med-ptr" label="PTR (Price to Retailer, ₹)">
                  <Input id="med-ptr" type="number" step="0.01" min="0" value={form.ptr} onChange={(e) => setForm({ ...form, ptr: e.target.value })} />
                </Field>
                <Field id="med-ptc" label="PTC (Price to Consumer, ₹)">
                  <Input id="med-ptc" type="number" step="0.01" min="0" value={form.ptc} onChange={(e) => setForm({ ...form, ptc: e.target.value })} />
                </Field>
              </div>
            </div>

            {/* Private Commercial Fields */}
            <div className="rounded border border-line bg-subtle/50 p-4 space-y-3">
              <p className="text-xs font-medium uppercase tracking-[0.08em] text-ink-muted">
                Private Commercial Details (never shown publicly)
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field id="med-cost" label="Internal purchase cost (₹)">
                  <Input id="med-cost" type="number" step="0.01" min="0" value={form.purchaseCost} onChange={(e) => setForm({ ...form, purchaseCost: e.target.value })} />
                </Field>
                <Field id="med-supplier" label="Distributor / supplier">
                  <Input id="med-supplier" value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })} />
                </Field>
                <Field id="med-notes" label="Internal notes" className="sm:col-span-2">
                  <Input id="med-notes" value={form.internalNotes} onChange={(e) => setForm({ ...form, internalNotes: e.target.value })} />
                </Field>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save medicine'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
