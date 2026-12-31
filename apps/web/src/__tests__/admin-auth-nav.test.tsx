import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AdminLoginPage from '@/app/admin/login/page';
import { AdminShell } from '@/components/admin/AdminShell';
import { AuthProvider } from '@/hooks/useAuth';

const mockReplace = vi.fn();
let currentPath = '/admin/login';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace, push: vi.fn() }),
  usePathname: () => currentPath,
}));

describe('Admin Login & Navigation', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockReplace.mockReset();
  });

  it('validates email and password fields on admin login', async () => {
    currentPath = '/admin/login';
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ success: false, error: { code: 'UNAUTHENTICATED', message: 'Not signed in' } }),
    } as Response);

    const user = userEvent.setup();
    render(
      <AuthProvider>
        <AdminLoginPage />
      </AuthProvider>,
    );

    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText(/enter a valid email address/i)).toBeInTheDocument();
    expect(await screen.findByText(/enter your password/i)).toBeInTheDocument();
  });

  it('renders all 10 required sidebar sections when signed in', async () => {
    currentPath = '/admin';
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/api/auth/me')) {
        return {
          ok: true,
          json: async () => ({
            success: true,
            data: {
              user: {
                id: 'u1',
                name: 'Rajesh Srivastava',
                email: 'owner@aarogyamedical.example',
                role: 'owner',
                lastLoginAt: null,
                permissions: ['pharmacy:write', 'inventory:write'],
              },
            },
          }),
        } as Response;
      }
      return {
        ok: true,
        json: async () => ({
          success: true,
          data: { pharmacy: { name: 'Aarogya Medical Store' }, notifications: [] },
        }),
      } as Response;
    });

    render(
      <AuthProvider>
        <AdminShell>
          <div>Dashboard body</div>
        </AdminShell>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Dashboard body')).toBeInTheDocument();
    });

    for (const label of [
      'Overview',
      'Pharmacy Profile',
      'Drug Licence',
      'Pharmacist',
      'Inventory',
      'Bulk Import',
      'QR Code',
      'Compliance',
      'Audit History',
      'Settings',
    ]) {
      expect(screen.getByRole('link', { name: label })).toBeInTheDocument();
    }
  });
});
