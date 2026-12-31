import type { Metadata } from 'next';
import Link from 'next/link';
import { EmptyState } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { CATEGORY_LABELS, DAY_LABELS, formatAddress, formatDate } from '@/lib/utils';
import { fetchPublicSiteData } from '@/services/server-api';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'About Pharmacy',
  description: 'Background, licensed premises details and operating hours of the pharmacy.',
};

export default async function AboutPage() {
  const data = await fetchPublicSiteData();
  if (!data) {
    return (
      <div className="mx-auto max-w-site px-4 py-14 sm:px-6">
        <EmptyState title="Pharmacy profile unavailable" description="Please try again shortly." />
      </div>
    );
  }

  const { pharmacy, licences } = data;
  const categoryName = pharmacy.categoryLabel || CATEGORY_LABELS[pharmacy.category];

  return (
    <div className="mx-auto max-w-site px-4 py-12 sm:px-6">
      <div className="max-w-3xl">
        <p className="eyebrow">About Pharmacy</p>
        <h1 className="heading-editorial mt-2 text-3xl font-normal sm:text-4xl">{pharmacy.name}</h1>
        <p className="mt-3 text-base text-ink-secondary">{pharmacy.tagline}</p>
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-7">
          <div className="overflow-hidden rounded border border-line bg-surface">
            <img
              src="/images/pharmacy-interior.jpg"
              alt={`Dispensing shelves at ${pharmacy.name}`}
              className="aspect-[3/2] w-full object-cover"
            />
          </div>

          <section aria-labelledby="overview-heading" className="space-y-4">
            <h2 id="overview-heading" className="heading-editorial text-2xl font-normal">
              Overview
            </h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-ink-secondary">
              {pharmacy.about || 'No additional description has been added yet.'}
            </p>
          </section>

          {pharmacy.disclosure.hospitalModeEnabled ? (
            <section className="rounded border border-line bg-surface p-5">
              <p className="eyebrow">Hospital Pharmacy Disclosures</p>
              <p className="mt-2 text-sm text-ink-secondary">
                This pharmacy is configured in hospital pharmacy mode. Additional medicine disclosure columns (such as generic composition, PTR and PTC where enabled) are shown in the medicine inventory directory.
              </p>
              {pharmacy.disclosure.publicNote ? (
                <p className="mt-2 text-sm text-ink">{pharmacy.disclosure.publicNote}</p>
              ) : null}
            </section>
          ) : null}
        </div>

        <aside className="space-y-6 lg:col-span-5">
          <div className="rounded border border-line bg-surface p-6">
            <p className="eyebrow">Key Facts</p>
            <dl className="mt-4 divide-y divide-line text-sm">
              <div className="py-3">
                <dt className="text-xs text-ink-muted">Category</dt>
                <dd className="mt-0.5 font-medium text-ink">{categoryName}</dd>
              </div>
              {pharmacy.establishedYear ? (
                <div className="py-3">
                  <dt className="text-xs text-ink-muted">Established</dt>
                  <dd className="mt-0.5 font-medium text-ink">{pharmacy.establishedYear}</dd>
                </div>
              ) : null}
              <div className="py-3">
                <dt className="text-xs text-ink-muted">Licence Holder</dt>
                <dd className="mt-0.5 font-medium text-ink">{pharmacy.licenceHolderName || 'Not recorded'}</dd>
              </div>
              <div className="py-3">
                <dt className="text-xs text-ink-muted">Licensed Premises</dt>
                <dd className="mt-0.5 text-ink">{formatAddress(pharmacy.address) || 'Not recorded'}</dd>
              </div>
              <div className="py-3">
                <dt className="text-xs text-ink-muted">Published Drug Licences</dt>
                <dd className="mt-0.5 font-medium text-ink">
                  {licences.length > 0 ? licences.map((l) => l.licenceNumber).join(', ') : 'None published'}
                </dd>
              </div>
              <div className="py-3">
                <dt className="text-xs text-ink-muted">Profile Last Updated</dt>
                <dd className="mt-0.5 text-ink">{formatDate(pharmacy.updatedAt)}</dd>
              </div>
            </dl>
          </div>

          <div className="rounded border border-line bg-surface p-6">
            <p className="eyebrow">Operating Hours</p>
            <dl className="mt-4 divide-y divide-line text-sm">
              {pharmacy.operatingHours.map((h) => (
                <div key={h.day} className="flex justify-between py-2">
                  <dt className="text-ink-secondary">{DAY_LABELS[h.day]}</dt>
                  <dd className="font-medium text-ink">{h.closed ? 'Closed' : `${h.open} – ${h.close}`}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button asChild size="sm">
                <Link href="/inventory">View medicine stock</Link>
              </Button>
              <Button asChild variant="secondary" size="sm">
                <Link href="/contact">Contact details</Link>
              </Button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
