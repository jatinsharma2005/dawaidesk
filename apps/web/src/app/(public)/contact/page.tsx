import type { Metadata } from 'next';
import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { Alert, EmptyState } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { DAY_LABELS, formatAddress } from '@/lib/utils';
import { fetchPublicSiteData } from '@/services/server-api';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Contact',
  description: 'Address, phone number, email, business hours and directions to the pharmacy.',
};

export default async function ContactPage() {
  const data = await fetchPublicSiteData();
  if (!data) {
    return (
      <div className="mx-auto max-w-site px-4 py-14 sm:px-6">
        <EmptyState title="Contact details unavailable" description="Please try again shortly." />
      </div>
    );
  }

  const { pharmacy } = data;
  const fullAddress = formatAddress(pharmacy.address);

  return (
    <div className="mx-auto max-w-site px-4 py-12 sm:px-6">
      <div className="max-w-3xl">
        <p className="eyebrow">Visit or Call</p>
        <h1 className="heading-editorial mt-2 text-3xl font-normal sm:text-4xl">Contact {pharmacy.name}</h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
          Please call the pharmacy counter directly to confirm availability of a specific strength or brand before visiting. We do not accept medicine orders or prescriptions online.
        </p>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded border border-line bg-surface p-6">
            <dl className="space-y-5 text-sm">
              <div className="flex gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                <div>
                  <dt className="text-xs uppercase tracking-[0.08em] text-ink-muted">Licensed Premises Address</dt>
                  <dd className="mt-1 leading-relaxed text-ink">{fullAddress || 'Not recorded'}</dd>
                </div>
              </div>

              {pharmacy.contact.phone ? (
                <div className="flex gap-3">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                  <div>
                    <dt className="text-xs uppercase tracking-[0.08em] text-ink-muted">Telephone</dt>
                    <dd className="mt-1 space-y-1">
                      <a href={`tel:${pharmacy.contact.phone.replace(/[^+\d]/g, '')}`} className="block font-medium text-ink hover:underline">
                        {pharmacy.contact.phone}
                      </a>
                      {pharmacy.contact.alternatePhone ? (
                        <a
                          href={`tel:${pharmacy.contact.alternatePhone.replace(/[^+\d]/g, '')}`}
                          className="block text-ink-secondary hover:underline"
                        >
                          {pharmacy.contact.alternatePhone}
                        </a>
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
                <Button asChild variant="secondary">
                  <a href={pharmacy.map.directionsUrl} target="_blank" rel="noopener noreferrer">
                    Get directions on Google Maps
                  </a>
                </Button>
              </div>
            ) : null}
          </div>

          <div className="rounded border border-line bg-surface p-6">
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.08em] text-ink-muted">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Business Hours</span>
            </div>
            <dl className="mt-4 divide-y divide-line text-sm">
              {pharmacy.operatingHours.map((h) => (
                <div key={h.day} className="flex justify-between py-2.5">
                  <dt className="text-ink-secondary">{DAY_LABELS[h.day]}</dt>
                  <dd className="font-medium text-ink">{h.closed ? 'Closed' : `${h.open} – ${h.close}`}</dd>
                </div>
              ))}
            </dl>
            {pharmacy.hoursNote ? <p className="mt-4 text-xs text-ink-muted">{pharmacy.hoursNote}</p> : null}
          </div>
        </div>

        <div className="lg:col-span-7">
          {pharmacy.map?.embedUrl ? (
            <div className="overflow-hidden rounded border border-line bg-surface">
              <iframe
                title={`Map showing location of ${pharmacy.name}`}
                src={pharmacy.map.embedUrl}
                className="h-[420px] w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          ) : (
            <div className="flex h-full min-h-[320px] flex-col justify-between rounded border border-line bg-surface p-6">
              <div>
                <p className="eyebrow">Location Map</p>
                <h2 className="heading-editorial mt-2 text-2xl font-normal">Find our premises</h2>
                <p className="mt-2 text-sm text-ink-secondary">{fullAddress}</p>
                <Alert tone="neutral" className="mt-5 text-xs">
                  An interactive Google Maps embed has not been configured yet. Use the directions link to open the location in Google Maps, or configure a Google Maps embed URL in Admin Settings.
                </Alert>
              </div>
              {pharmacy.map?.directionsUrl ? (
                <div className="mt-6">
                  <Button asChild>
                    <a href={pharmacy.map.directionsUrl} target="_blank" rel="noopener noreferrer">
                      Open location in Google Maps
                    </a>
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
