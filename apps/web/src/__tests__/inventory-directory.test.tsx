import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { InventoryDirectory } from '@/features/inventory/InventoryDirectory';
import { INVENTORY_DISCLAIMER } from '@/lib/utils';

const mockPush = vi.fn();
const mockReplace = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
  usePathname: () => '/admin',
}));

const sampleItems = [
  {
    id: '1',
    name: 'Paracetamol 650 mg',
    brandName: 'Dolo-650',
    genericName: 'Paracetamol IP 650 mg',
    manufacturer: 'Micro Labs Ltd.',
    category: 'Analgesic',
    packSize: 'Strip of 15 tablets',
    strength: '650 mg',
    dosageForm: 'Tablet',
    availability: 'in_stock' as const,
    publicDescription: '',
    updatedAt: '2026-12-30T10:00:00.000Z',
  },
  {
    id: '2',
    name: 'Salbutamol Inhaler',
    brandName: 'Asthalin',
    genericName: 'Salbutamol 100 mcg',
    manufacturer: 'Cipla Ltd.',
    category: 'Respiratory',
    packSize: '200 doses',
    strength: '100 mcg',
    dosageForm: 'Inhaler',
    availability: 'limited' as const,
    publicDescription: '',
    updatedAt: '2026-12-30T10:00:00.000Z',
  },
];

describe('Public InventoryDirectory', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders medicines, availability badges and the required legal disclaimer', () => {
    render(
      <InventoryDirectory
        initialItems={sampleItems}
        initialMeta={{ page: 1, limit: 25, total: 2, totalPages: 1 }}
        initialCategories={['Analgesic', 'Respiratory']}
        inventoryLastUpdatedAt="2026-12-30T10:00:00.000Z"
        disclosure={{ hospitalModeEnabled: false, showGenericName: false, showPtr: false, showPtc: false, publicNote: '' }}
      />,
    );

    expect(screen.getByText(INVENTORY_DISCLAIMER)).toBeInTheDocument();
    expect(screen.getAllByText('Paracetamol 650 mg').length).toBeGreaterThan(0);
    expect(screen.getAllByText('In Stock').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Limited Availability').length).toBeGreaterThan(0);
    // Must not expose any e-commerce controls
    expect(screen.queryByText(/add to cart/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/buy now/i)).not.toBeInTheDocument();
  });

  it('queries the public inventory API when searching by medicine name', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        data: [sampleItems[1]],
        meta: {
          page: 1,
          limit: 25,
          total: 1,
          totalPages: 1,
          categories: ['Analgesic', 'Respiratory'],
          inventoryLastUpdatedAt: '2026-12-30T10:00:00.000Z',
        },
      }),
    } as Response);

    const user = userEvent.setup();
    render(
      <InventoryDirectory
        initialItems={sampleItems}
        initialMeta={{ page: 1, limit: 25, total: 2, totalPages: 1 }}
        initialCategories={['Analgesic', 'Respiratory']}
        inventoryLastUpdatedAt="2026-12-30T10:00:00.000Z"
        disclosure={{ hospitalModeEnabled: false, showGenericName: false, showPtr: false, showPtc: false, publicNote: '' }}
      />,
    );

    await user.type(screen.getByPlaceholderText(/search medicine/i), 'Asthalin');

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(expect.stringContaining('/api/inventory?q=Asthalin'), expect.any(Object));
    });
  });
});
