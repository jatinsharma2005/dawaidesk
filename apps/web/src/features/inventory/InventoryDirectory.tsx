'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { Alert, EmptyState } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { AvailabilityBadge } from '@/components/ui/status-badges';
import { INVENTORY_DISCLAIMER, formatCurrencyInr, formatDateTime } from '@/lib/utils';
import { api } from '@/services/api';
import type { DisclosureSettings, PaginationMeta, PublicInventoryItem } from '@/types/api';

interface Props {
  initialItems: PublicInventoryItem[];
  initialMeta: PaginationMeta;
  initialCategories: string[];
  inventoryLastUpdatedAt: string | null;
  disclosure: DisclosureSettings;
}

export function InventoryDirectory({
  initialItems,
  initialMeta,
  initialCategories,
  inventoryLastUpdatedAt,
  disclosure,
}: Props) {
  const [items, setItems] = useState<PublicInventoryItem[]>(initialItems);
  const [meta, setMeta] = useState<PaginationMeta>(initialMeta);
  const [categories, setCategories] = useState<string[]>(initialCategories);
  const [lastUpdated, setLastUpdated] = useState<string | null>(inventoryLastUpdatedAt);

  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [availability, setAvailability] = useState('');
  const [sort, setSort] = useState('name');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const didMount = useRef(false);

  const fetchItems = useCallback(async (params: { q: string; category: string; availability: string; sort: string; page: number }) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listPublicInventory({
        q: params.q || undefined,
        category: params.category || undefined,
        availability: params.availability || undefined,
        sort: params.sort,
        page: params.page,
        limit: 25,
      });
      setItems(res.data);
      if (res.meta) {
        setMeta({
          page: res.meta.page,
          limit: res.meta.limit,
          total: res.meta.total,
          totalPages: res.meta.totalPages,
        });
        if (res.meta.categories) setCategories(res.meta.categories);
        setLastUpdated(res.meta.inventoryLastUpdatedAt ?? null);
      }
    } catch {
      setError('Could not load medicine availability right now. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!didMount.current) {
      didMount.current = true;
      return;
    }
    const timer = setTimeout(() => {
      void fetchItems({ q, category, availability, sort, page });
    }, 250);
    return () => clearTimeout(timer);
  }, [q, category, availability, sort, page, fetchItems]);

  const showHospitalCols = disclosure.hospitalModeEnabled;

  function resetFilters() {
    setQ('');
    setCategory('');
    setAvailability('');
    setSort('name');
    setPage(1);
  }

  return (
    <div className="space-y-6">
      <Alert tone="neutral" title="Public information directory">
        <p>{INVENTORY_DISCLAIMER}</p>
        {showHospitalCols && disclosure.publicNote ? <p className="mt-2 font-medium text-ink">{disclosure.publicNote}</p> : null}
      </Alert>

      {/* Search & Filters */}
      <div className="rounded border border-line bg-surface p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative lg:col-span-5">
            <label htmlFor="inventory-search" className="sr-only">
              Search by medicine name, brand, generic composition or manufacturer
            </label>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
            <Input
              id="inventory-search"
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search medicine, brand, salt or manufacturer..."
              className="pl-9"
            />
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="inventory-category" className="sr-only">Filter by category</label>
            <Select
              id="inventory-category"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="inventory-availability" className="sr-only">Filter by availability</label>
            <Select
              id="inventory-availability"
              value={availability}
              onChange={(e) => {
                setAvailability(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              <option value="in_stock">In Stock</option>
              <option value="limited">Limited Availability</option>
              <option value="out_of_stock">Out of Stock</option>
            </Select>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="inventory-sort" className="sr-only">Sort medicines</label>
            <Select
              id="inventory-sort"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
            >
              <option value="name">Sort: A–Z</option>
              <option value="-updatedAt">Sort: Recently updated</option>
            </Select>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-ink-muted">
          <p>
            Showing <span className="font-medium text-ink">{items.length}</span> of{' '}
            <span className="font-medium text-ink">{meta.total}</span> listed medicines
            {loading ? ' · Updating…' : ''}
          </p>
          <div className="flex items-center gap-4">
            <span>Stock last updated: {formatDateTime(lastUpdated)}</span>
            {(q || category || availability) ? (
              <button type="button" onClick={resetFilters} className="font-medium text-ink underline underline-offset-4">
                Clear filters
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {error ? <Alert tone="danger">{error}</Alert> : null}

      {items.length === 0 ? (
        <EmptyState
          title="No medicines match your search"
          description="Try a different medicine name, brand, or clear the active filters. You can also call the pharmacy directly to ask about availability."
          action={
            (q || category || availability) ? (
              <Button variant="secondary" size="sm" onClick={resetFilters}>
                Clear all filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-x-auto rounded border border-line bg-surface md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-subtle/60 text-xs uppercase tracking-[0.06em] text-ink-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Medicine</th>
                  <th className="px-4 py-3 font-medium">Brand</th>
                  {showHospitalCols && disclosure.showGenericName ? <th className="px-4 py-3 font-medium">Generic Name</th> : null}
                  <th className="px-4 py-3 font-medium">Manufacturer</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Pack Size</th>
                  {showHospitalCols && disclosure.showPtr ? <th className="px-4 py-3 font-medium">PTR</th> : null}
                  {showHospitalCols && disclosure.showPtc ? <th className="px-4 py-3 font-medium">PTC</th> : null}
                  <th className="px-4 py-3 font-medium">Availability</th>
                  <th className="px-4 py-3 font-medium">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {items.map((item) => (
                  <tr key={item.id} className="align-top hover:bg-canvas/60">
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-ink">{item.name}</p>
                      <p className="text-xs text-ink-muted">
                        {[item.dosageForm, item.strength].filter(Boolean).join(' · ')}
                      </p>
                      {!showHospitalCols && item.genericName ? (
                        <p className="mt-0.5 text-xs text-ink-muted">{item.genericName}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5 text-ink-secondary">{item.brandName || '—'}</td>
                    {showHospitalCols && disclosure.showGenericName ? (
                      <td className="px-4 py-3.5 text-ink-secondary">{item.genericName || '—'}</td>
                    ) : null}
                    <td className="px-4 py-3.5 text-ink-secondary">{item.manufacturer}</td>
                    <td className="px-4 py-3.5 text-ink-secondary">{item.category || 'General'}</td>
                    <td className="px-4 py-3.5 text-ink-secondary">{item.packSize}</td>
                    {showHospitalCols && disclosure.showPtr ? (
                      <td className="px-4 py-3.5 font-mono text-xs text-ink">{formatCurrencyInr(item.disclosure?.ptr)}</td>
                    ) : null}
                    {showHospitalCols && disclosure.showPtc ? (
                      <td className="px-4 py-3.5 font-mono text-xs text-ink">{formatCurrencyInr(item.disclosure?.ptc)}</td>
                    ) : null}
                    <td className="px-4 py-3.5">
                      <AvailabilityBadge status={item.availability} />
                    </td>
                    <td className="px-4 py-3.5 text-xs text-ink-muted whitespace-nowrap">
                      {formatDateTime(item.updatedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="grid gap-3 md:hidden">
            {items.map((item) => (
              <article key={item.id} className="rounded border border-line bg-surface p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold text-ink">{item.name}</h2>
                    {item.brandName ? <p className="text-xs text-ink-secondary">Brand: {item.brandName}</p> : null}
                  </div>
                  <AvailabilityBadge status={item.availability} />
                </div>

                {item.genericName ? <p className="mt-2 text-xs text-ink-muted">{item.genericName}</p> : null}

                <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3 text-xs">
                  <div>
                    <dt className="text-ink-muted">Manufacturer</dt>
                    <dd className="text-ink">{item.manufacturer}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-muted">Pack size</dt>
                    <dd className="text-ink">{item.packSize}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-muted">Category</dt>
                    <dd className="text-ink">{item.category || 'General'}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-muted">Updated</dt>
                    <dd className="text-ink">{formatDateTime(item.updatedAt)}</dd>
                  </div>
                  {showHospitalCols && disclosure.showPtr ? (
                    <div>
                      <dt className="text-ink-muted">PTR</dt>
                      <dd className="font-mono text-ink">{formatCurrencyInr(item.disclosure?.ptr)}</dd>
                    </div>
                  ) : null}
                  {showHospitalCols && disclosure.showPtc ? (
                    <div>
                      <dt className="text-ink-muted">PTC</dt>
                      <dd className="font-mono text-ink">{formatCurrencyInr(item.disclosure?.ptc)}</dd>
                    </div>
                  ) : null}
                </dl>
              </article>
            ))}
          </div>

          {meta.totalPages > 1 ? (
            <nav aria-label="Inventory pagination" className="flex items-center justify-between border-t border-line pt-4">
              <p className="text-xs text-ink-muted">
                Page {meta.page} of {meta.totalPages}
              </p>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" disabled={meta.page <= 1 || loading} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={meta.page >= meta.totalPages || loading}
                  onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            </nav>
          ) : null}
        </>
      )}
    </div>
  );
}
