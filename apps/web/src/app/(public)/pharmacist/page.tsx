import type { Metadata } from 'next';
import { Alert, EmptyState } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { REGISTRATION_STATUS_LABELS, formatDate } from '@/lib/utils';
import { fetchPublicSiteData } from '@/services/server-api';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Registered Pharmacist',
  description: 'Qualification, State Pharmacy Council registration and professional details of the pharmacist supervising dispensing.',
};

export default async function PharmacistPage() {
  const data = await fetchPublicSiteData();
  const pharmacists = data?.pharmacists ?? [];
  const isDemo = Boolean(data?.pharmacy.isDemo);

  return (
    <div className="mx-auto max-w-site px-4 py-12 sm:px-6">
      <div className="max-w-3xl">
        <p className="eyebrow">Dispensing Supervision</p>
        <h1 className="heading-editorial mt-2 text-3xl font-normal sm:text-4xl">Registered pharmacist</h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
          Prescription dispensing and pharmacy supervision are carried out by a registered pharmacist. Only details consented for public disclosure are shown here; supporting certificates are kept privately on file for inspection.
        </p>
      </div>

      {isDemo ? (
        <Alert tone="warn" className="mt-6">
          Demonstration data: The pharmacist name, portrait and registration number shown below are fictional sample entries and not real State Pharmacy Council credentials.
        </Alert>
      ) : null}

      {pharmacists.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="No pharmacist profile is currently published"
            description="Pharmacist profiles appear here after the pharmacy records consent and verifies the registration details."
          />
        </div>
      ) : (
        <div className="mt-8 space-y-8">
          {pharmacists.map((p) => (
            <article key={p.id} className="grid gap-8 rounded border border-line bg-surface p-6 md:grid-cols-12 md:p-8">
              <div className="md:col-span-4 lg:col-span-3">
                <div className="overflow-hidden rounded border border-line bg-canvas">
                  {p.photoUrl ? (
                    <img
                      src={p.photoUrl}
                      alt={`Photograph of ${p.fullName}`}
                      className="aspect-[3/4] w-full object-cover"
                    />
                  ) : (
                    <div className="flex aspect-[3/4] items-center justify-center p-4 text-center text-xs text-ink-muted">
                      No photograph uploaded
                    </div>
                  )}
                </div>
              </div>

              <div className="md:col-span-8 lg:col-span-9">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="font-serif text-2xl font-normal text-ink">{p.fullName}</h2>
                  {p.isPrimary ? <Badge tone="neutral">Primary Pharmacist</Badge> : null}
                  <Badge tone={p.registrationStatus === 'active' ? 'ok' : 'warn'}>
                    {REGISTRATION_STATUS_LABELS[p.registrationStatus]}
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-ink-secondary">{p.qualification}</p>

                <dl className="mt-6 grid gap-5 border-y border-line py-5 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <dt className="text-xs uppercase tracking-[0.08em] text-ink-muted">Registration Number</dt>
                    <dd className="mt-1 font-mono text-sm text-ink">{p.registrationNumber}</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-[0.08em] text-ink-muted">State Pharmacy Council</dt>
                    <dd className="mt-1 text-sm text-ink">{p.stateCouncil}</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-[0.08em] text-ink-muted">Registration Valid Until</dt>
                    <dd className="mt-1 text-sm text-ink">{formatDate(p.registrationValidUntil)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-[0.08em] text-ink-muted">Associated Since</dt>
                    <dd className="mt-1 text-sm text-ink">{formatDate(p.effectiveFrom)}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs uppercase tracking-[0.08em] text-ink-muted">Internal Verification</dt>
                    <dd className="mt-1 text-sm text-ink">
                      {p.verificationStatus === 'verified' && p.reviewedAt
                        ? `Matched against the certificate on file by the pharmacy on ${formatDate(p.reviewedAt)} (not an official council check).`
                        : 'Not independently verified online.'}
                    </dd>
                  </div>
                </dl>

                {p.professionalSummary ? (
                  <p className="mt-5 text-sm leading-relaxed text-ink-secondary">{p.professionalSummary}</p>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
