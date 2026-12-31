import Link from 'next/link';
import { ArrowRight, MapPin, Phone, Mail, Clock } from 'lucide-react';
import { Alert, EmptyState } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { AvailabilityBadge } from '@/components/ui/status-badges';
import {
  CATEGORY_LABELS,
  DAY_LABELS,
  INVENTORY_DISCLAIMER,
  formatAddress,
  formatDate,
  formatDateTime,
} from '@/lib/utils';
import { fetchPublicSiteData } from '@/services/server-api';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const data = await fetchPublicSiteData();

  if (!data) {
    return (
      <div className="mx-auto max-w-site px-4 py-16 sm:px-6">
        <EmptyState
          title="Pharmacy information is currently unavailable"
          description="Could not reach the pharmacy directory service. Start the API server and seed the database, then refresh this page."
        />
      </div>
    );
  }

  const { pharmacy, licences, pharmacists, inventoryPreview, inventoryCount } = data;
  const primaryPharmacist = pharmacists.find((p) => p.isPrimary) ?? pharmacists[0] ?? null;
  const primaryLicence = licences[0] ?? null;
  const categoryName = pharmacy.categoryLabel || CATEGORY_LABELS[pharmacy.category];
  const fullAddress = formatAddress(pharmacy.address);
  const locationLine = [pharmacy.address.locality, pharmacy.address.city, pharmacy.address.state].filter(Boolean).join(', ');

  return (
    <div>
      {/* B. Hero */}
      <section className="border-b border-line bg-surface">
        <div className="mx-auto grid max-w-site gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:items-center lg:gap-12 lg:py-16">
          <div className="lg:col-span-6">
            <p className="eyebrow">{categoryName}</p>
            <h1 className="heading-editorial mt-3 text-3xl font-normal leading-[1.15] sm:text-4xl lg:text-[44px]">
              {pharmacy.name}
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-ink-secondary">
              {pharmacy.tagline ||
                'Transparent pharmacy details, registered pharmacist credentials and regularly updated medicine availability for patients and families.'}
            </p>
            {locationLine ? (
              <p className="mt-4 flex items-center gap-2 text-sm text-ink-muted">
                <MapPin className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                <span>{locationLine}</span>
              </p>
            ) : null}

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Button asChild size="lg">
                <Link href="/inventory">
                  View medicine stock
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild variant="secondary" size="lg">
                <Link href="/contact">Contact pharmacy</Link>
              </Button>
            </div>

            <div className="mt-8 grid grid-cols-2 gap-4 border-t border-line pt-6 sm:grid-cols-3">
              <div>
                <p className="text-xs text-ink-muted">Published medicines</p>
                <p className="mt-1 text-lg font-semibold text-ink">{inventoryCount}</p>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Stock last updated</p>
                <p className="mt-1 text-sm font-medium text-ink">{formatDate(pharmacy.inventoryLastUpdatedAt)}</p>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <p className="text-xs text-ink-muted">Active drug licences</p>
                <p className="mt-1 text-sm font-medium text-ink">{licences.length > 0 ? `${licences.length} on record` : 'Not published'}</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded border border-line bg-canvas">
              <img
                src="/images/pharmacy-interior.jpg"
                alt={`Interior shelves and dispensing counter of ${pharmacy.name}`}
                className="aspect-[3/2] w-full object-cover"
              />
            </div>
            <p className="mt-2 text-xs text-ink-muted">
              {pharmacy.isDemo
                ? 'Illustrative pharmacy interior photograph for demonstration purposes.'
                : `${pharmacy.name} — ${locationLine}`}
            </p>
          </div>
        </div>
      </section>

      {/* C. Pharmacy Information */}
      <section aria-labelledby="pharmacy-info-heading" className="mx-auto max-w-site px-4 py-14 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Licensed Premises</p>
            <h2 id="pharmacy-info-heading" className="heading-editorial mt-2 text-2xl font-normal sm:text-3xl">
              Pharmacy information
            </h2>
          </div>
          <Link href="/compliance" className="text-sm font-medium text-ink underline-offset-4 hover:underline">
            View all licences & disclosures
          </Link>
        </div>

        <dl className="mt-6 grid divide-y divide-line overflow-hidden rounded border border-line bg-surface sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-3">
          <div className="p-5 sm:border-b sm:border-r sm:border-line">
            <dt className="text-xs uppercase tracking-[0.08em] text-ink-muted">Pharmacy Name</dt>
            <dd className="mt-1.5 text-sm font-medium text-ink">{pharmacy.name}</dd>
          </div>
          <div className="p-5 sm:border-b lg:border-r sm:border-line">
            <dt className="text-xs uppercase tracking-[0.08em] text-ink-muted">Category</dt>
            <dd className="mt-1.5 text-sm font-medium text-ink">{categoryName}</dd>
          </div>
          <div className="p-5 sm:border-b sm:border-r lg:border-r-0 sm:border-line">
            <dt className="text-xs uppercase tracking-[0.08em] text-ink-muted">Drug Licence Number</dt>
            <dd className="mt-1.5 text-sm font-medium text-ink">
              {licences.length > 0 ? licences.map((l) => l.licenceNumber).join(' / ') : 'Not published yet'}
            </dd>
            {primaryLicence ? <p className="mt-0.5 text-xs text-ink-muted">{primaryLicence.licenceType}</p> : null}
          </div>
          <div className="p-5 sm:border-r sm:border-line">
            <dt className="text-xs uppercase tracking-[0.08em] text-ink-muted">Licence Holder</dt>
            <dd className="mt-1.5 text-sm font-medium text-ink">{pharmacy.licenceHolderName || primaryLicence?.licenceHolderName || 'Not recorded'}</dd>
          </div>
          <div className="p-5 sm:col-span-2">
            <dt className="text-xs uppercase tracking-[0.08em] text-ink-muted">Licensed Premises Address</dt>
            <dd className="mt-1.5 text-sm text-ink">{fullAddress || primaryLicence?.premisesAddress || 'Not recorded'}</dd>
          </div>
        </dl>
      </section>

      {/* D. Registered Pharmacist */}
      <section aria-labelledby="pharmacist-heading" className="border-y border-line bg-surface">
        <div className="mx-auto max-w-site px-4 py-14 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Dispensing Supervision</p>
              <h2 id="pharmacist-heading" className="heading-editorial mt-2 text-2xl font-normal sm:text-3xl">
                Registered pharmacist
              </h2>
            </div>
            <Link href="/pharmacist" className="text-sm font-medium text-ink underline-offset-4 hover:underline">
              Full pharmacist profile
            </Link>
          </div>

          {primaryPharmacist ? (
            <div className="mt-8 grid gap-8 md:grid-cols-12 md:items-start">
              <div className="md:col-span-4 lg:col-span-3">
                <div className="overflow-hidden rounded border border-line bg-canvas">
                  {primaryPharmacist.photoUrl ? (
                    <img
                      src={primaryPharmacist.photoUrl}
                      alt={`Portrait of registered pharmacist ${primaryPharmacist.fullName}`}
                      className="aspect-[3/4] w-full object-cover"
                    />
                  ) : (
                    <div className="flex aspect-[3/4] w-full items-center justify-center text-sm text-ink-muted">
                      No photograph published
                    </div>
                  )}
                </div>
              </div>
              <div className="md:col-span-8 lg:col-span-9">
                <h3 className="font-serif text-2xl font-normal text-ink">{primaryPharmacist.fullName}</h3>
                <p className="mt-1 text-sm text-ink-secondary">{primaryPharmacist.qualification}</p>

                <dl className="mt-5 grid gap-4 border-y border-line py-5 sm:grid-cols-3">
                  <div>
                    <dt className="text-xs uppercase tracking-[0.08em] text-ink-muted">Registration Number</dt>
                    <dd className="mt-1 font-mono text-sm text-ink">{primaryPharmacist.registrationNumber}</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-[0.08em] text-ink-muted">State Pharmacy Council</dt>
                    <dd className="mt-1 text-sm text-ink">{primaryPharmacist.stateCouncil}</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-[0.08em] text-ink-muted">Record Status</dt>
                    <dd className="mt-1 text-sm text-ink">
                      {primaryPharmacist.reviewedAt
                        ? `Matched on file (${formatDate(primaryPharmacist.reviewedAt)})`
                        : 'On file'}
                    </dd>
                  </div>
                </dl>

                {primaryPharmacist.professionalSummary ? (
                  <p className="mt-5 max-w-2xl text-sm leading-relaxed text-ink-secondary">
                    {primaryPharmacist.professionalSummary}
                  </p>
                ) : null}
              </div>
            </div>
          ) : (
            <div className="mt-6">
              <EmptyState
                title="No registered pharmacist details published yet"
                description="Pharmacist details appear here once consent is recorded and credentials are verified by the pharmacy."
              />
            </div>
          )}
        </div>
      </section>

      {/* E. Medicine Inventory Preview */}
      <section aria-labelledby="inventory-preview-heading" className="mx-auto max-w-site px-4 py-14 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Public Stock Directory</p>
            <h2 id="inventory-preview-heading" className="heading-editorial mt-2 text-2xl font-normal sm:text-3xl">
              Selected medicine availability
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Last updated: {formatDateTime(pharmacy.inventoryLastUpdatedAt)}
            </p>
          </div>
          <Button asChild variant="secondary">
            <Link href="/inventory">
              Browse all {inventoryCount} medicines
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>

        {inventoryPreview.length > 0 ? (
          <>
            <div className="mt-6 hidden overflow-x-auto rounded border border-line bg-surface md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line bg-subtle/60 text-xs uppercase tracking-[0.06em] text-ink-muted">
                  <tr>
                    <th className="px-4 py-3 font-medium">Medicine</th>
                    <th className="px-4 py-3 font-medium">Brand</th>
                    <th className="px-4 py-3 font-medium">Manufacturer</th>
                    <th className="px-4 py-3 font-medium">Pack Size</th>
                    <th className="px-4 py-3 font-medium">Availability</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {inventoryPreview.map((item) => (
                    <tr key={item.id} className="hover:bg-canvas/60">
                      <td className="px-4 py-3.5 font-medium text-ink">{item.name}</td>
                      <td className="px-4 py-3.5 text-ink-secondary">{item.brandName || '—'}</td>
                      <td className="px-4 py-3.5 text-ink-secondary">{item.manufacturer}</td>
                      <td className="px-4 py-3.5 text-ink-secondary">{item.packSize}</td>
                      <td className="px-4 py-3.5">
                        <AvailabilityBadge status={item.availability} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-6 grid gap-3 md:hidden">
              {inventoryPreview.map((item) => (
                <div key={item.id} className="rounded border border-line bg-surface p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-ink">{item.name}</p>
                      {item.brandName ? <p className="text-xs text-ink-muted">{item.brandName}</p> : null}
                    </div>
                    <AvailabilityBadge status={item.availability} />
                  </div>
                  <p className="mt-2 text-xs text-ink-secondary">
                    {item.manufacturer} · {item.packSize}
                  </p>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="mt-6">
            <EmptyState
              title="No medicines listed yet"
              description="Medicines published in the pharmacy administration dashboard will appear here automatically."
            />
          </div>
        )}

        <Alert tone="neutral" className="mt-6 text-xs">
          {INVENTORY_DISCLAIMER}
        </Alert>
      </section>

      {/* F. Trust & Public Information */}
      <section aria-labelledby="transparency-heading" className="border-y border-line bg-surface">
        <div className="mx-auto grid max-w-site gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <p className="eyebrow">Public Information Transparency</p>
            <h2 id="transparency-heading" className="heading-editorial mt-2 text-2xl font-normal sm:text-3xl">
              Clear pharmacy records, without online selling
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-ink-secondary">
              Patients and carers should be able to confirm who runs a neighbourhood pharmacy, who supervises dispensing, and whether a medicine is currently on the shelf before travelling across town.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
              This website is strictly an information directory maintained by {pharmacy.name}. Medicines are dispensed only at the licensed premises under the supervision of a registered pharmacist against valid prescriptions where required.
            </p>
            <div className="mt-6 grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
              <div>
                <p className="text-xs uppercase tracking-[0.08em] text-ink-muted">Last Inventory Update</p>
                <p className="mt-1 text-sm font-medium text-ink">{formatDateTime(pharmacy.inventoryLastUpdatedAt)}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.08em] text-ink-muted">Stock Review Schedule</p>
                <p className="mt-1 text-sm font-medium text-ink">Every {pharmacy.inventoryReviewIntervalDays} days</p>
              </div>
            </div>
          </div>
          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded border border-line bg-canvas">
              <img
                src="/images/counter-detail.jpg"
                alt="Pharmacist organising medicine packs at the counter"
                className="aspect-[3/2] w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* G. Contact */}
      <section aria-labelledby="home-contact-heading" className="mx-auto max-w-site px-4 pt-14 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Visit or Call</p>
            <h2 id="home-contact-heading" className="heading-editorial mt-2 text-2xl font-normal sm:text-3xl">
              Contact & operating hours
            </h2>
          </div>
          <Link href="/contact" className="text-sm font-medium text-ink underline-offset-4 hover:underline">
            Directions & full details
          </Link>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="rounded border border-line bg-surface p-6 lg:col-span-6">
            <dl className="space-y-4 text-sm">
              <div className="flex gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                <div>
                  <dt className="text-xs uppercase tracking-[0.08em] text-ink-muted">Address</dt>
                  <dd className="mt-1 text-ink">{fullAddress || 'Not recorded'}</dd>
                </div>
              </div>
              {pharmacy.contact.phone ? (
                <div className="flex gap-3">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                  <div>
                    <dt className="text-xs uppercase tracking-[0.08em] text-ink-muted">Phone</dt>
                    <dd className="mt-1">
                      <a href={`tel:${pharmacy.contact.phone.replace(/[^+\d]/g, '')}`} className="font-medium text-ink hover:underline">
                        {pharmacy.contact.phone}
                      </a>
                      {pharmacy.contact.alternatePhone ? (
                        <span className="ml-2 text-ink-muted">/ {pharmacy.contact.alternatePhone}</span>
                      ) : null}
                    </dd>
                  </div>
                </div>
              ) : null}
              {pharmacy.contact.email ? (
                <div className="flex gap-3">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                  <div>
                    <dt className="text-xs uppercase tracking-[0.08em] text-ink-muted">Email</dt>
                    <dd className="mt-1">
                      <a href={`mailto:${pharmacy.contact.email}`} className="text-ink hover:underline">
                        {pharmacy.contact.email}
                      </a>
                    </dd>
                  </div>
                </div>
              ) : null}
            </dl>
            {pharmacy.map?.directionsUrl ? (
              <div className="mt-6 border-t border-line pt-4">
                <Button asChild variant="secondary" size="sm">
                  <a href={pharmacy.map.directionsUrl} target="_blank" rel="noopener noreferrer">
                    Open in Google Maps
                  </a>
                </Button>
              </div>
            ) : null}
          </div>

          <div className="rounded border border-line bg-surface p-6 lg:col-span-6">
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.08em] text-ink-muted">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Business Hours</span>
            </div>
            {pharmacy.operatingHours.length > 0 ? (
              <dl className="mt-4 divide-y divide-line text-sm">
                {pharmacy.operatingHours.map((h) => (
                  <div key={h.day} className="flex items-center justify-between py-2">
                    <dt className="text-ink-secondary">{DAY_LABELS[h.day]}</dt>
                    <dd className="font-medium text-ink">{h.closed ? 'Closed' : `${h.open} – ${h.close}`}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="mt-3 text-sm text-ink-muted">Operating hours have not been published yet.</p>
            )}
            {pharmacy.hoursNote ? <p className="mt-3 text-xs text-ink-muted">{pharmacy.hoursNote}</p> : null}
          </div>
        </div>
      </section>
    </div>
  );
}
