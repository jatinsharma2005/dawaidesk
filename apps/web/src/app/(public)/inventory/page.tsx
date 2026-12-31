import type { Metadata } from 'next';
import { EmptyState } from '@/components/ui/alert';
import { InventoryDirectory } from '@/features/inventory/InventoryDirectory';
import { fetchInitialInventory } from '@/services/server-api';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Medicine Inventory',
  description: 'Searchable public medicine availability directory. Information only — does not sell medicines online.',
};

export default async function InventoryPage() {
  const initial = await fetchInitialInventory();

  return (
    <div className="mx-auto max-w-site px-4 py-12 sm:px-6">
      <div className="max-w-3xl">
        <p className="eyebrow">Stock Directory</p>
        <h1 className="heading-editorial mt-2 text-3xl font-normal sm:text-4xl">Medicine inventory</h1>
        <p className="mt-2 text-sm text-ink-secondary">
          Search by medicine name, brand, composition or manufacturer to check current shelf status before visiting the pharmacy.
        </p>
      </div>

      <div className="mt-8">
        {initial ? (
          <InventoryDirectory
            initialItems={initial.items}
            initialMeta={{
              page: initial.meta.page,
              limit: initial.meta.limit,
              total: initial.meta.total,
              totalPages: initial.meta.totalPages,
            }}
            initialCategories={initial.meta.categories}
            inventoryLastUpdatedAt={initial.meta.inventoryLastUpdatedAt}
            disclosure={initial.meta.disclosure}
          />
        ) : (
          <EmptyState
            title="Inventory service unavailable"
            description="Could not load medicine availability from the server. Please try again in a moment."
          />
        )}
      </div>
    </div>
  );
}
