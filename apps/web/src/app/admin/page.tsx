'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Alert, EmptyState } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ComplianceStatusBadge } from '@/components/ui/status-badges';
import { formatDate, formatDateTime } from '@/lib/utils';
import { api } from '@/services/api';
import type { ComplianceItemDto, OverviewData } from '@/types/api';

export default function AdminOverviewPage() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getOverview()
      .then(setData)
      .catch(() => setError('Could not load dashboard overview.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <p className="text-sm text-ink-muted">Loading overview…</p>;
  }
  if (error || !data) {
    return <Alert tone="danger">{error ?? 'Overview data unavailable.'}</Alert>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Dashboard</p>
          <h1 className="heading-editorial mt-1 text-2xl font-normal sm:text-3xl">Overview</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="secondary" size="sm">
            <Link href="/admin/inventory">Update stock</Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/admin/qr-code">QR code</Link>
          </Button>
        </div>
      </div>

      {data.pharmacy.isDemo ? (
        <Alert tone="warn" title="Demonstration data active">
          This workspace is populated with fictional sample data for Aarogya Medical Store. Replace it with real verified pharmacy records before going live.
        </Alert>
      ) : null}

      {/* Key Operational Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs uppercase tracking-[0.08em] text-ink-muted">Information Completion</p>
            <p className="mt-2 text-2xl font-semibold text-ink">{data.completion.percent}%</p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-subtle">
              <div className="h-full bg-ink" style={{ width: `${data.completion.percent}%` }} />
            </div>
            <p className="mt-2 text-xs text-ink-muted">
              {data.completion.done} of {data.completion.total} checks complete
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="text-xs uppercase tracking-[0.08em] text-ink-muted">Medicine Inventory</p>
            <p className="mt-2 text-2xl font-semibold text-ink">{data.inventory.total}</p>
            <p className="mt-1 text-xs text-ink-secondary">
              {data.inventory.published} published · {data.inventory.inStock} in stock · {data.inventory.limited} limited · {data.inventory.outOfStock} out
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="text-xs uppercase tracking-[0.08em] text-ink-muted">Last Stock Update</p>
            <p className="mt-2 text-base font-semibold text-ink">{formatDateTime(data.inventory.lastUpdatedAt)}</p>
            <p className="mt-1 text-xs text-ink-muted">
              Next review: {formatDate(data.inventory.nextReviewAt)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="text-xs uppercase tracking-[0.08em] text-ink-muted">Profile Last Updated</p>
            <p className="mt-2 text-base font-semibold text-ink">{formatDateTime(data.pharmacy.updatedAt)}</p>
            <p className="mt-1 text-xs text-ink-muted">
              Compliance: {data.compliance.complete}/{data.compliance.total} complete
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Missing Information */}
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Missing Information</CardTitle>
            <CardDescription>Items recommended for a complete public pharmacy record.</CardDescription>
          </CardHeader>
          <CardContent>
            {data.completion.missing.length === 0 ? (
              <p className="text-sm text-status-ok">All core pharmacy profile and publication fields are filled in.</p>
            ) : (
              <ul className="divide-y divide-line text-sm">
                {data.completion.missing.map((m) => (
                  <li key={m.label} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="text-ink-secondary">{m.label}</span>
                    <Link href={m.href} className="inline-flex items-center gap-1 text-xs font-medium text-ink hover:underline">
                      Complete <ArrowRight className="h-3 w-3" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Compliance Checklist Status */}
        <Card className="lg:col-span-6">
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div>
              <CardTitle>Compliance Checklist</CardTitle>
              <CardDescription>
                {data.compliance.complete} complete · {data.compliance.incomplete} missing · {data.compliance.needsReview} review needed
              </CardDescription>
            </div>
            <Link href="/admin/compliance" className="text-xs font-medium text-ink underline-offset-4 hover:underline">
              Open checklist
            </Link>
          </CardHeader>
          <CardContent>
            {data.compliance.outstanding.length === 0 ? (
              <p className="text-sm text-status-ok">No outstanding compliance checklist items.</p>
            ) : (
              <ul className="divide-y divide-line text-sm">
                {data.compliance.outstanding.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                    <Link href={item.actionPath} className="min-w-0 truncate text-ink hover:underline">
                      {item.title}
                    </Link>
                    <ComplianceStatusBadge status={item.status as ComplianceItemDto['status']} />
                  </li>
                ))}
              </ul>
            )}
            {data.compliance.pendingLegalVerification > 0 ? (
              <p className="mt-4 text-xs text-ink-muted">
                {data.compliance.pendingLegalVerification} checklist items reference directions awaiting verification against official signed government orders.
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {/* Recent Admin Activities */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <div>
            <CardTitle>Recent Admin Activity</CardTitle>
            <CardDescription>Immutable log of administrative changes across this pharmacy.</CardDescription>
          </div>
          <Link href="/admin/audit-logs" className="text-xs font-medium text-ink underline-offset-4 hover:underline">
            View full audit history
          </Link>
        </CardHeader>
        <CardContent>
          {data.recentActivity.length === 0 ? (
            <EmptyState title="No activity logged yet" description="Administrative actions will appear here automatically." />
          ) : (
            <ul className="divide-y divide-line text-sm">
              {data.recentActivity.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div className="min-w-0">
                    <p className="text-ink">{a.summary}</p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      {a.userName || 'System'} · <span className="font-mono">{a.action}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone="neutral">{a.entity}</Badge>
                    <span className="text-xs text-ink-muted whitespace-nowrap">{formatDateTime(a.createdAt)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
