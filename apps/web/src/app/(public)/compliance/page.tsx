import type { Metadata } from 'next';
import { Alert, EmptyState } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { RequirementBadge } from '@/components/ui/status-badges';
import { CATEGORY_LABELS, formatDate, formatDateTime } from '@/lib/utils';
import { fetchPublicCompliance } from '@/services/server-api';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Compliance Information',
  description: 'Published drug licences, pharmacist supervision details, inventory update records and regulatory disclosure notes.',
};

export default async function CompliancePage() {
  const data = await fetchPublicCompliance();

  if (!data) {
    return (
      <div className="mx-auto max-w-site px-4 py-14 sm:px-6">
        <EmptyState title="Compliance information unavailable" description="Could not load regulatory disclosures right now." />
      </div>
    );
  }

  const { pharmacy, licences, pharmacists, inventory, disclosureStandards } = data;

  return (
    <div className="mx-auto max-w-site space-y-12 px-4 py-12 sm:px-6">
      <div className="max-w-3xl">
        <p className="eyebrow">Regulatory Disclosures</p>
        <h1 className="heading-editorial mt-2 text-3xl font-normal sm:text-4xl">Compliance information</h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
          Public record of drug licences, registered pharmacist details and stock update timing for {pharmacy.name} (
          {pharmacy.categoryLabel || CATEGORY_LABELS[pharmacy.category]}). Supporting licence scans and private internal records are never exposed publicly.
        </p>
      </div>

      <Alert tone="neutral" title="Important notice on legal verification">
        This page is published directly by the pharmacy for public transparency. DawaiDesk is not government-approved or legally certified, and items marked{' '}
        <span className="font-medium text-ink">Pending legal verification</span> reference directions reported in secondary sources whose original signed government orders have not yet been verified here.
      </Alert>

      {/* Drug Licences */}
      <section aria-labelledby="licences-heading">
        <h2 id="licences-heading" className="heading-editorial text-2xl font-normal">
          Drug licences on record
        </h2>
        {licences.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              title="No drug licences published yet"
              description="Licence details appear here once verified by the pharmacy owner and published."
            />
          </div>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {licences.map((l) => (
              <div key={l.id} className="rounded border border-line bg-surface p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs uppercase tracking-[0.08em] text-ink-muted">{l.licenceType}</p>
                    <p className="mt-1 font-mono text-base font-medium text-ink">{l.licenceNumber}</p>
                  </div>
                  <Badge tone={l.verificationStatus === 'verified' ? 'ok' : 'neutral'}>
                    {l.verificationStatus === 'verified' ? 'Matched on file' : 'On record'}
                  </Badge>
                </div>
                <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
                  <div>
                    <dt className="text-xs text-ink-muted">Licence Holder</dt>
                    <dd className="text-ink">{l.licenceHolderName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">Licensed Premises</dt>
                    <dd className="text-ink">{l.premisesAddress}</dd>
                  </div>
                  {l.licensingAuthority ? (
                    <div>
                      <dt className="text-xs text-ink-muted">Licensing Authority</dt>
                      <dd className="text-ink">{l.licensingAuthority}</dd>
                    </div>
                  ) : null}
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <dt className="text-xs text-ink-muted">Issue Date</dt>
                      <dd className="text-ink">{formatDate(l.issueDate)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-ink-muted">Expiry / Validity</dt>
                      <dd className="text-ink">{formatDate(l.expiryDate)}</dd>
                    </div>
                  </div>
                </dl>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Summary Ledger */}
      <section aria-labelledby="records-summary-heading">
        <h2 id="records-summary-heading" className="heading-editorial text-2xl font-normal">
          Maintenance & supervision summary
        </h2>
        <dl className="mt-4 grid gap-4 sm:grid-cols-3">
          <div className="rounded border border-line bg-surface p-5">
            <dt className="text-xs uppercase tracking-[0.08em] text-ink-muted">Published Pharmacists</dt>
            <dd className="mt-1 text-lg font-semibold text-ink">{pharmacists.length}</dd>
            <p className="mt-1 text-xs text-ink-muted">
              {pharmacists.map((p) => `${p.fullName} (${p.registrationNumber})`).join(', ') || 'None published'}
            </p>
          </div>
          <div className="rounded border border-line bg-surface p-5">
            <dt className="text-xs uppercase tracking-[0.08em] text-ink-muted">Last Stock Update</dt>
            <dd className="mt-1 text-base font-semibold text-ink">{formatDateTime(inventory.lastUpdatedAt)}</dd>
            <p className="mt-1 text-xs text-ink-muted">Review cadence: every {inventory.reviewIntervalDays} days</p>
          </div>
          <div className="rounded border border-line bg-surface p-5">
            <dt className="text-xs uppercase tracking-[0.08em] text-ink-muted">Next Scheduled Review</dt>
            <dd className="mt-1 text-base font-semibold text-ink">{formatDate(inventory.nextReviewAt)}</dd>
            <p className="mt-1 text-xs text-ink-muted">Online ordering: disabled (information only)</p>
          </div>
        </dl>
      </section>

      {/* Reference Disclosure Standards */}
      <section aria-labelledby="standards-heading">
        <h2 id="standards-heading" className="heading-editorial text-2xl font-normal">
          Disclosure framework & source status
        </h2>
        <p className="mt-2 max-w-3xl text-sm text-ink-secondary">
          Below is the list of disclosure items tracked by this pharmacy, together with the verification status of each underlying legal reference.
        </p>

        <div className="mt-5 overflow-x-auto rounded border border-line bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-subtle/60 text-xs uppercase tracking-[0.06em] text-ink-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Disclosure Item</th>
                <th className="px-4 py-3 font-medium">Classification</th>
                <th className="px-4 py-3 font-medium">Referenced Source & Authority</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {disclosureStandards.map((item) => (
                <tr key={item.key} className="align-top">
                  <td className="px-4 py-3.5">
                    <p className="font-medium text-ink">{item.title}</p>
                    <p className="text-xs text-ink-muted">{item.group}</p>
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <RequirementBadge level={item.requirementLevel} />
                  </td>
                  <td className="px-4 py-3.5 text-xs leading-relaxed text-ink-secondary">
                    <p className="font-medium text-ink">{item.legalReference.sourceTitle || 'Internal good practice'}</p>
                    {item.legalReference.authority ? <p>{item.legalReference.authority}</p> : null}
                    {item.legalReference.notes ? <p className="mt-1 text-ink-muted">{item.legalReference.notes}</p> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
