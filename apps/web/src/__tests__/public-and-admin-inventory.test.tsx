import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PublicHeader } from '@/components/public/PublicHeader';
import AdminInventoryPage from '@/app/admin/inventory/page';
import { AuthProvider } from '@/hooks/useAuth';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/',
}));

describe('Public Header & Admin Inventory Management', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders public navigation links, demo notice and mobile toggle', async () => {
    const user = userEvent.setup();
    render(
      <PublicHeader
        pharmacy={{
          name: 'Aarogya Medical Store',
          category: 'retail',
          categoryLabel: 'Retail Pharmacy',
          tagline: '',
          about: '',
          establishedYear: 2016,
          licenceHolderName: 'Rajesh',
          address: { line1: 'Shop 14', line2: '', locality: 'Gomti Nagar', city: 'Lucknow', district: 'Lucknow', state: 'Uttar Pradesh', pincode: '226010', country: 'India' },
          contact: { phone: '+91 98765 43210', alternatePhone: '', email: 'care@aarogyamedical.example' },
          operatingHours: [],
          hoursNote: '',
          logoUrl: null,
          website: { publicUrl: 'http://localhost:3000' },
          map: { embedUrl: '', directionsUrl: '' },
          disclosure: { hospitalModeEnabled: false, showGenericName: false, showPtr: false, showPtc: false, publicNote: '' },
          inventoryReviewIntervalDays: 7,
          inventoryLastUpdatedAt: null,
          isDemo: true,
          updatedAt: '2026-12-30T00:00:00.000Z',
        }}
      />,
    );

    expect(screen.getByText(/demonstration site:/i)).toBeInTheDocument();
    expect(screen.getByText('Aarogya Medical Store')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Medicine Inventory' })).toBeInTheDocument();

    const mobileBtn = screen.getByRole('button', { name: /open navigation menu/i });
    await user.click(mobileBtn);
    expect(screen.getByRole('navigation', { name: /mobile navigation/i })).toBeInTheDocument();
  });

  it('allows creating a medicine from Admin Inventory page', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes('/api/auth/me')) {
        return {
          ok: true,
          json: async () => ({
            success: true,
            data: { user: { id: 'u1', name: 'Owner', email: 'o@e.co', role: 'owner', lastLoginAt: null, permissions: ['inventory:write'] } },
          }),
        } as Response;
      }
      if (init?.method === 'POST' && url.includes('/api/inventory')) {
        return {
          ok: true,
          status: 201,
          json: async () => ({ success: true, data: { id: 'm2', name: 'Ibuprofen 400 mg' } }),
        } as Response;
      }
      return {
        ok: true,
        json: async () => ({
          success: true,
          data: [],
          meta: { page: 1, limit: 25, total: 0, totalPages: 1, categories: [], manufacturers: [] },
        }),
      } as Response;
    });

    const user = userEvent.setup();
    render(
      <AuthProvider>
        <AdminInventoryPage />
      </AuthProvider>,
    );

    const addBtn = await screen.findByRole('button', { name: /add medicine/i });
    await user.click(addBtn);

    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText(/medicine name/i), 'Ibuprofen 400 mg');
    await user.type(within(dialog).getByLabelText(/manufacturer/i), 'Abbott India');
    await user.type(within(dialog).getByLabelText(/pack size/i), 'Strip of 15 tablets');
    await user.click(within(dialog).getByRole('button', { name: /save medicine/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        '/api/inventory',
        expect.objectContaining({ method: 'POST' }),
      );
    });
  });
});
