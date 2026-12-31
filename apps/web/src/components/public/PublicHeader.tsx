'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, Phone, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { PublicPharmacy } from '@/types/api';

const NAV_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/about', label: 'About Pharmacy' },
  { href: '/pharmacist', label: 'Registered Pharmacist' },
  { href: '/inventory', label: 'Medicine Inventory' },
  { href: '/compliance', label: 'Compliance' },
  { href: '/contact', label: 'Contact' },
];

export function PublicHeader({ pharmacy }: { pharmacy: PublicPharmacy | null }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const name = pharmacy?.name ?? 'DawaiDesk Pharmacy';
  const location = [pharmacy?.address?.city, pharmacy?.address?.state].filter(Boolean).join(', ');
  const phone = pharmacy?.contact?.phone;
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  return (
    <header className="border-b border-line bg-surface">
      {pharmacy?.isDemo ? (
        <div className="border-b border-status-warn-border bg-status-warn-bg px-4 py-2 text-center text-xs text-status-warn">
          <span className="font-medium">Demonstration site:</span> All pharmacy details, licence numbers, pharmacist credentials and stock records shown below are fictional sample data and not verified real credentials.
        </div>
      ) : null}

      <div className="mx-auto flex max-w-site items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <Link href="/" className="flex min-w-0 items-center gap-3">
          {pharmacy?.logoUrl ? (
            <img
              src={pharmacy.logoUrl}
              alt={`${name} logo`}
              className="h-10 w-10 shrink-0 rounded border border-line object-contain bg-canvas p-1"
            />
          ) : (
            <span
              aria-hidden="true"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-line-strong bg-canvas font-serif text-base font-medium text-ink"
            >
              {initials || 'DD'}
            </span>
          )}
          <div className="min-w-0">
            <span className="block truncate font-serif text-lg font-medium leading-tight text-ink sm:text-xl">{name}</span>
            {location ? <span className="block truncate text-xs text-ink-muted">{location}</span> : null}
          </div>
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((item) => {
            const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'rounded px-3 py-2 text-sm transition-colors',
                  active ? 'bg-subtle font-medium text-ink' : 'text-ink-secondary hover:bg-subtle/70 hover:text-ink',
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          {phone ? (
            <a
              href={`tel:${phone.replace(/[^+\d]/g, '')}`}
              className="hidden items-center gap-1.5 rounded border border-line-strong px-3 py-2 text-xs font-medium text-ink transition-colors hover:bg-subtle sm:inline-flex"
            >
              <Phone className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
              <span>{phone}</span>
            </a>
          ) : null}

          <button
            type="button"
            aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="inline-flex h-10 w-10 items-center justify-center rounded border border-line-strong text-ink hover:bg-subtle lg:hidden"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open ? (
        <nav aria-label="Mobile navigation" className="border-t border-line bg-surface px-4 py-3 lg:hidden">
          <ul className="space-y-1">
            {NAV_LINKS.map((item) => {
              const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className={cn(
                      'block rounded px-3 py-2.5 text-sm',
                      active ? 'bg-subtle font-medium text-ink' : 'text-ink-secondary hover:bg-subtle',
                    )}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
          {phone ? (
            <div className="mt-3 border-t border-line pt-3">
              <a
                href={`tel:${phone.replace(/[^+\d]/g, '')}`}
                className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-ink"
              >
                <Phone className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                {phone}
              </a>
            </div>
          ) : null}
        </nav>
      ) : null}
    </header>
  );
}
