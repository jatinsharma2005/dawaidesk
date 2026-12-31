import Link from 'next/link';
import { CATEGORY_LABELS, INVENTORY_DISCLAIMER, formatAddress } from '@/lib/utils';
import type { PublicPharmacy } from '@/types/api';

export function PublicFooter({ pharmacy }: { pharmacy: PublicPharmacy | null }) {
  const name = pharmacy?.name ?? 'DawaiDesk Pharmacy';
  const category = pharmacy ? pharmacy.categoryLabel || CATEGORY_LABELS[pharmacy.category] : 'Licensed Pharmacy';
  const address = formatAddress(pharmacy?.address);

  return (
    <footer className="mt-20 border-t border-line bg-surface text-sm text-ink-secondary">
      <div className="mx-auto max-w-site px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="font-serif text-xl font-medium text-ink">{name}</p>
            <p className="mt-1 text-xs uppercase tracking-[0.1em] text-ink-muted">{category}</p>
            {address ? <p className="mt-4 max-w-sm leading-relaxed text-ink-secondary">{address}</p> : null}
            {pharmacy?.isDemo ? (
              <p className="mt-3 text-xs text-status-warn">
                Fictional demonstration data — not an operating medical store.
              </p>
            ) : null}
          </div>

          <div className="md:col-span-3">
            <p className="eyebrow">Pages</p>
            <ul className="mt-3 space-y-2">
              <li><Link href="/" className="hover:text-ink hover:underline">Home</Link></li>
              <li><Link href="/about" className="hover:text-ink hover:underline">About Pharmacy</Link></li>
              <li><Link href="/pharmacist" className="hover:text-ink hover:underline">Registered Pharmacist</Link></li>
              <li><Link href="/inventory" className="hover:text-ink hover:underline">Medicine Inventory</Link></li>
              <li><Link href="/compliance" className="hover:text-ink hover:underline">Compliance Information</Link></li>
              <li><Link href="/contact" className="hover:text-ink hover:underline">Contact</Link></li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <p className="eyebrow">Contact</p>
            <dl className="mt-3 space-y-2">
              {pharmacy?.contact?.phone ? (
                <div>
                  <dt className="sr-only">Phone</dt>
                  <dd>
                    <a href={`tel:${pharmacy.contact.phone.replace(/[^+\d]/g, '')}`} className="font-medium text-ink hover:underline">
                      {pharmacy.contact.phone}
                    </a>
                  </dd>
                </div>
              ) : null}
              {pharmacy?.contact?.email ? (
                <div>
                  <dt className="sr-only">Email</dt>
                  <dd>
                    <a href={`mailto:${pharmacy.contact.email}`} className="hover:text-ink hover:underline">
                      {pharmacy.contact.email}
                    </a>
                  </dd>
                </div>
              ) : null}
              {pharmacy?.hoursNote ? <p className="pt-1 text-xs text-ink-muted">{pharmacy.hoursNote}</p> : null}
            </dl>
          </div>
        </div>

        <div className="mt-10 border-t border-line pt-6 text-xs leading-relaxed text-ink-muted">
          <p>{INVENTORY_DISCLAIMER}</p>
          <p className="mt-2">
            Information published here is maintained directly by the pharmacy using DawaiDesk. DawaiDesk is a pharmacy information-management tool and is not a government portal or regulatory certification authority.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p>© {new Date().getFullYear()} {name}. All rights reserved.</p>
            <Link href="/admin/login" className="text-ink-muted underline-offset-4 hover:text-ink hover:underline">
              Pharmacy administrator sign in
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
