'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  Bell,
  Building2,
  ClipboardCheck,
  ExternalLink,
  FileBadge,
  FileSpreadsheet,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  QrCode,
  Settings,
  UserCheck,
  X,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';
import { api } from '@/services/api';
import type { OverviewData } from '@/types/api';

const SIDEBAR_ITEMS = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/admin/profile', label: 'Pharmacy Profile', icon: Building2 },
  { href: '/admin/licence', label: 'Drug Licence', icon: FileBadge },
  { href: '/admin/pharmacist', label: 'Pharmacist', icon: UserCheck },
  { href: '/admin/inventory', label: 'Inventory', icon: Package, exact: true },
  { href: '/admin/inventory/import', label: 'Bulk Import', icon: FileSpreadsheet },
  { href: '/admin/qr-code', label: 'QR Code', icon: QrCode },
  { href: '/admin/compliance', label: 'Compliance', icon: ClipboardCheck },
  { href: '/admin/audit-logs', label: 'Audit History', icon: History },
  { href: '/admin/settings', label: 'Settings', icon: Settings },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [pharmacyName, setPharmacyName] = useState('DawaiDesk');
  const [notifications, setNotifications] = useState<OverviewData['notifications']>([]);

  const isLoginPage = pathname === '/admin/login';

  useEffect(() => {
    if (!loading && !user && !isLoginPage) {
      router.replace('/admin/login');
    }
  }, [loading, user, isLoginPage, router]);

  useEffect(() => {
    if (!user || isLoginPage) return;
    api
      .getOverview()
      .then((d) => {
        setPharmacyName(d.pharmacy.name);
        setNotifications(d.notifications);
      })
      .catch(() => {
        // Non-blocking top-bar metadata fetch
      });
  }, [user, isLoginPage, pathname]);

  if (isLoginPage) {
    return <>{children}</>;
  }

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-4 text-sm text-ink-muted">
        Verifying session…
      </div>
    );
  }

  async function handleLogout() {
    await logout();
    router.replace('/admin/login');
  }

  const NavList = ({ onSelect }: { onSelect?: () => void }) => (
    <nav aria-label="Admin sidebar navigation" className="space-y-0.5 px-3 py-4">
      {SIDEBAR_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onSelect}
            className={cn(
              'flex items-center gap-2.5 rounded px-3 py-2 text-sm transition-colors',
              active ? 'bg-ink text-white font-medium' : 'text-ink-secondary hover:bg-subtle hover:text-ink',
            )}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-canvas lg:flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-60 shrink-0 flex-col border-r border-line bg-surface lg:flex">
        <div className="flex h-16 items-center border-b border-line px-5">
          <Link href="/admin" className="min-w-0">
            <span className="block font-serif text-lg font-medium text-ink">DawaiDesk</span>
            <span className="block truncate text-[11px] uppercase tracking-[0.1em] text-ink-muted">Administration</span>
          </Link>
        </div>
        <div className="flex-1 overflow-y-auto">
          <NavList />
        </div>
        <div className="border-t border-line p-3">
          <Link
            href="/"
            target="_blank"
            className="flex items-center justify-between rounded px-3 py-2 text-xs text-ink-secondary hover:bg-subtle hover:text-ink"
          >
            <span>View public website</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen ? (
        <div className="no-print fixed inset-0 z-50 lg:hidden">
          <div className="fixed inset-0 bg-ink/40" onClick={() => setDrawerOpen(false)} />
          <aside className="fixed inset-y-0 left-0 flex w-64 max-w-[85vw] flex-col border-r border-line bg-surface">
            <div className="flex h-16 items-center justify-between border-b border-line px-4">
              <span className="font-serif text-lg font-medium text-ink">DawaiDesk</span>
              <button
                type="button"
                aria-label="Close navigation drawer"
                onClick={() => setDrawerOpen(false)}
                className="rounded p-1.5 text-ink-muted hover:bg-subtle hover:text-ink"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <NavList onSelect={() => setDrawerOpen(false)} />
            </div>
            <div className="border-t border-line p-3">
              <Link
                href="/"
                target="_blank"
                className="flex items-center justify-between rounded px-3 py-2 text-xs text-ink-secondary hover:bg-subtle"
              >
                <span>View public website</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </aside>
        </div>
      ) : null}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line bg-surface px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open admin navigation"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded border border-line-strong text-ink hover:bg-subtle lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">{pharmacyName}</p>
              <p className="hidden text-xs text-ink-muted sm:block">Pharmacy administration dashboard</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Notifications */}
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  aria-label={`Notifications (${notifications.length})`}
                  className="relative inline-flex h-9 w-9 items-center justify-center rounded border border-line-strong bg-surface text-ink-secondary hover:bg-subtle hover:text-ink"
                >
                  <Bell className="h-4 w-4" />
                  {notifications.length > 0 ? (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-ink px-1 text-[10px] font-medium text-white">
                      {notifications.length}
                    </span>
                  ) : null}
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  sideOffset={6}
                  className="z-50 w-80 max-w-[90vw] rounded border border-line bg-surface p-2 text-sm text-ink shadow-sm"
                >
                  <p className="border-b border-line px-2 py-1.5 text-xs font-medium uppercase tracking-[0.08em] text-ink-muted">
                    Attention needed
                  </p>
                  {notifications.length === 0 ? (
                    <p className="px-2 py-4 text-center text-xs text-ink-muted">No pending alerts.</p>
                  ) : (
                    <div className="mt-1 max-h-72 space-y-1 overflow-y-auto">
                      {notifications.map((n) => (
                        <DropdownMenu.Item key={n.id} asChild>
                          <Link
                            href={n.href}
                            className="block rounded px-2.5 py-2 text-xs leading-relaxed text-ink-secondary outline-none hover:bg-subtle hover:text-ink"
                          >
                            <span
                              className={cn(
                                'mr-1.5 inline-block h-1.5 w-1.5 rounded-full align-middle',
                                n.level === 'critical' && 'bg-status-danger',
                                n.level === 'warning' && 'bg-status-warn',
                                n.level === 'info' && 'bg-ink-muted',
                              )}
                            />
                            {n.message}
                          </Link>
                        </DropdownMenu.Item>
                      ))}
                    </div>
                  )}
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>

            {/* Profile menu */}
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  className="flex h-9 items-center gap-2 rounded border border-line-strong bg-surface px-3 text-xs font-medium text-ink hover:bg-subtle"
                >
                  <span className="max-w-[120px] truncate">{user.name}</span>
                  <span className="hidden rounded bg-subtle px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-ink-muted sm:inline">
                    {user.role}
                  </span>
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  sideOffset={6}
                  className="z-50 w-56 rounded border border-line bg-surface p-1.5 text-sm text-ink shadow-sm"
                >
                  <div className="border-b border-line px-2.5 py-2">
                    <p className="truncate font-medium text-ink">{user.name}</p>
                    <p className="truncate text-xs text-ink-muted">{user.email}</p>
                  </div>
                  <DropdownMenu.Item asChild>
                    <Link
                      href="/admin/settings"
                      className="mt-1 flex items-center gap-2 rounded px-2.5 py-2 text-xs text-ink-secondary outline-none hover:bg-subtle hover:text-ink"
                    >
                      <Settings className="h-3.5 w-3.5" />
                      Account & settings
                    </Link>
                  </DropdownMenu.Item>
                  <DropdownMenu.Item
                    onSelect={() => void handleLogout()}
                    className="flex cursor-pointer items-center gap-2 rounded px-2.5 py-2 text-xs text-status-danger outline-none hover:bg-status-danger-bg"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign out
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>

            <button
              type="button"
              onClick={() => void handleLogout()}
              aria-label="Sign out"
              title="Sign out"
              className="hidden h-9 items-center gap-1.5 rounded border border-line-strong px-2.5 text-xs text-ink-secondary hover:bg-subtle hover:text-ink sm:inline-flex"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
